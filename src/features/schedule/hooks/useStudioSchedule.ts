import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import type {
  AttendanceStatus,
  CalendarEventRow,
  GroupedSession,
  Student,
  StudentHistoryEntry,
} from '../../../types/database';
import { syncSelectedCalendar } from '../../calendar-sync/services/googleCalendarService';

export function useStudioSchedule(params: {
  instructorId: string | undefined;
  calendarId: string | null | undefined;
  providerToken: string | null;
  onSyncCompleted: (isoTimestamp: string) => void;
}) {
  const { instructorId, calendarId, providerToken, onSyncCompleted } = params;

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const fetchEvents = useCallback(async (targetCalendarId: string, date: Date) => {
    setLoadingEvents(true);
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const { data, error } = await supabase
      .from('calendar_events')
      .select(
        `
        id, google_event_id, raw_student_name, start_time, end_time, status,
        students ( id, source_calendar_id, full_name, age, pilates_level, permanent_health_alerts ),
        session_notes ( id, calendar_event_id, student_id, instructor_id, attendance_status, note_text, created_at, updated_at )
      `
      )
      .eq('source_calendar_id', targetCalendarId)
      .gte('start_time', startOfDay.toISOString())
      .lte('start_time', endOfDay.toISOString())
      .order('start_time', { ascending: true });

    setLoadingEvents(false);

    if (error) {
      setScheduleError('Erro ao carregar as sessões deste dia.');
      return;
    }

    const normalizedEvents = ((data ?? []) as any[]).map((ev) => ({
      ...ev,
      session_notes: Array.isArray(ev.session_notes)
        ? ev.session_notes
        : ev.session_notes
          ? [ev.session_notes]
          : [],
    }));

    setEvents(normalizedEvents as CalendarEventRow[]);
  }, []);

  useEffect(() => {
    if (calendarId) {
      void fetchEvents(calendarId, selectedDate);
    } else {
      setEvents([]);
    }
  }, [calendarId, selectedDate, fetchEvents]);

  const triggerSync = useCallback(
    async (overrideCalendarId?: string, silent = false) => {
      const targetCalId = overrideCalendarId ?? calendarId;
      if (!targetCalId || !instructorId) return;

      if (!providerToken) {
        if (!silent) {
          setScheduleError('Token Google expirado. Clica em Reautenticar para sincronizar.');
        }
        return;
      }

      setSyncing(true);
      if (!silent) setScheduleError(null);

      try {
        const result = await syncSelectedCalendar({
          instructorId,
          calendarId: targetCalId,
          providerToken,
        });

        await fetchEvents(targetCalId, selectedDate);
        onSyncCompleted(new Date().toISOString());

        if (!silent) {
          const cancelSuffix =
            result.cancelledCount > 0 ? `, ${result.cancelledCount} canceladas` : '';
          setSyncMessage(`Sincronizado (${result.syncedCount} aulas${cancelSuffix})`);
          setTimeout(() => setSyncMessage(null), 4000);
        }
      } catch (err: unknown) {
        if (!silent) {
          setScheduleError(
            err instanceof Error ? err.message : 'Falha na sincronização com o Google Calendar.'
          );
        }
      } finally {
        setSyncing(false);
      }
    },
    [calendarId, instructorId, providerToken, fetchEvents, selectedDate, onSyncCompleted]
  );

  const groupedSessions = useMemo<GroupedSession[]>(() => {
    const groups = new Map<string, GroupedSession>();
    for (const ev of events) {
      const key = `${ev.start_time}_${ev.end_time}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(ev);
      } else {
        groups.set(key, { key, start: ev.start_time, end: ev.end_time, items: [ev] });
      }
    }
    return Array.from(groups.values());
  }, [events]);

  const updateAttendance = useCallback(
    async (eventRow: CalendarEventRow, status: AttendanceStatus) => {
      if (!instructorId) return;
      const existingNote = eventRow.session_notes[0];

      const { data, error } = await supabase
        .from('session_notes')
        .upsert(
          {
            calendar_event_id: eventRow.id,
            student_id: eventRow.students.id,
            instructor_id: instructorId,
            attendance_status: status,
            note_text: existingNote?.note_text ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'calendar_event_id' }
        )
        .select()
        .single();

      if (error) {
        setScheduleError(`Erro ao guardar presença: ${error.message}`);
        return;
      }

      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventRow.id ? { ...ev, session_notes: [data as any] } : ev
        )
      );
    },
    [instructorId]
  );

  const saveSessionNote = useCallback(
    async (eventRow: CalendarEventRow, text: string): Promise<boolean> => {
      if (!instructorId) return false;
      const existingNote = eventRow.session_notes[0];

      const { data, error } = await supabase
        .from('session_notes')
        .upsert(
          {
            calendar_event_id: eventRow.id,
            student_id: eventRow.students.id,
            instructor_id: instructorId,
            attendance_status: existingNote?.attendance_status ?? 'pending',
            note_text: text,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'calendar_event_id' }
        )
        .select()
        .single();

      if (error) {
        setScheduleError(`Erro ao guardar observação: ${error.message}`);
        return false;
      }

      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventRow.id ? { ...ev, session_notes: [data as any] } : ev
        )
      );
      return true;
    },
    [instructorId]
  );

  const fetchStudentHistory = useCallback(
    async (studentId: string): Promise<StudentHistoryEntry[]> => {
      const { data, error } = await supabase
        .from('session_notes')
        .select(
          `
          id, note_text, attendance_status, created_at,
          instructors ( full_name ),
          calendar_events ( start_time )
        `
        )
        .eq('student_id', studentId)
        .not('note_text', 'is', null)
        .neq('note_text', '')
        .order('created_at', { ascending: false });

      if (error) {
        setScheduleError('Não foi possível carregar o histórico do aluno.');
        return [];
      }

      return (data ?? []) as unknown as StudentHistoryEntry[];
    },
    []
  );

  const saveStudentProfile = useCallback(async (updated: Student): Promise<boolean> => {
    const { error } = await supabase
      .from('students')
      .update({
        age: updated.age,
        pilates_level: updated.pilates_level,
        permanent_health_alerts: updated.permanent_health_alerts,
        updated_at: new Date().toISOString(),
      })
      .eq('id', updated.id);

    if (error) {
      setScheduleError('Erro ao atualizar a ficha do aluno.');
      return false;
    }

    setEvents((prev) =>
      prev.map((ev) => (ev.students.id === updated.id ? { ...ev, students: updated } : ev))
    );
    return true;
  }, []);

  return {
    selectedDate,
    setSelectedDate,
    events,
    groupedSessions,
    loadingEvents,
    syncing,
    syncMessage,
    scheduleError,
    setScheduleError,
    triggerSync,
    updateAttendance,
    saveSessionNote,
    fetchStudentHistory,
    saveStudentProfile,
  };
}