import { useState, useEffect, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabaseClient';
import type { InstructorProfile } from '../../../types/database';
import type { GoogleCalendarOption } from '../../../types/googleCalendar';
import { listAvailableCalendars } from '../../calendar-sync/services/googleCalendarService';

const PROVIDER_TOKEN_KEY = 'google_provider_token';

export function useInstructorAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [providerToken, setProviderToken] = useState<string | null>(() =>
    localStorage.getItem(PROVIDER_TOKEN_KEY)
  );
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [availableCalendars, setAvailableCalendars] = useState<GoogleCalendarOption[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!isMounted) return;
      if (error) setAuthError(error.message);
      const currentSession = data.session;
      setSession(currentSession);

      if (currentSession?.provider_token) {
        setProviderToken(currentSession.provider_token);
        localStorage.setItem(PROVIDER_TOKEN_KEY, currentSession.provider_token);
      }
      setIsInitializing(false);
    });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.provider_token) {
        setProviderToken(newSession.provider_token);
        localStorage.setItem(PROVIDER_TOKEN_KEY, newSession.provider_token);
      }
    });

    return () => {
      isMounted = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('instructors')
      .select('id, email, full_name, selected_calendar_id, selected_calendar_name, last_synced_at')
      .eq('id', userId)
      .single();

    if (error) {
      setAuthError('Não foi possível carregar o perfil do instrutor.');
      return null;
    }

    const typedProfile = data as InstructorProfile;
    setProfile(typedProfile);
    return typedProfile;
  }, []);

  useEffect(() => {
    if (session?.user.id) {
      void loadProfile(session.user.id);
    } else {
      setProfile(null);
    }
  }, [session?.user.id, loadProfile]);

  const fetchCalendars = useCallback(async () => {
    if (!providerToken) {
      setAuthError('Sessão Google expirada para listar calendários. Clica em Reautenticar.');
      return;
    }
    try {
      setAuthError(null);
      const calendars = await listAvailableCalendars(providerToken);
      setAvailableCalendars(calendars);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Erro inesperado ao listar calendários.');
    }
  }, [providerToken]);

  const selectCalendar = useCallback(
    async (cal: GoogleCalendarOption) => {
      if (!session?.user.id) return false;

      const { error } = await supabase
        .from('instructors')
        .update({
          selected_calendar_id: cal.id,
          selected_calendar_name: cal.summary,
        })
        .eq('id', session.user.id);

      if (error) {
        setAuthError('Erro ao guardar preferência de calendário.');
        return false;
      }

      setProfile((prev) =>
        prev
          ? { ...prev, selected_calendar_id: cal.id, selected_calendar_name: cal.summary }
          : null
      );
      return true;
    },
    [session?.user.id]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.readonly',
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (error) setAuthError(error.message);
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(PROVIDER_TOKEN_KEY);
    setProviderToken(null);
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  return {
    session,
    providerToken,
    profile,
    setProfile,
    availableCalendars,
    isInitializing,
    authError,
    setAuthError,
    fetchCalendars,
    selectCalendar,
    signInWithGoogle,
    signOut,
  };
}
