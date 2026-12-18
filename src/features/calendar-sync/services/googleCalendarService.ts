import { supabase } from '../../../lib/supabaseClient';
import type {
  GoogleCalendarOption,
  GoogleCalendarListResponse,
  GoogleCalendarEventsResponse,
  SyncResult,
} from '../../../types/googleCalendar';

const GOOGLE_CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export async function listAvailableCalendars(
  providerToken: string
): Promise<GoogleCalendarOption[]> {
  const response = await fetch(`${GOOGLE_CALENDAR_API_BASE}/users/me/calendarList`, {
    headers: { Authorization: `Bearer ${providerToken}` },
  });

  if (!response.ok) {
    throw new Error(
      'Não foi possível obter a lista de calendários Google. Verifica se a sessão está ativa.'
    );
  }

  const data = (await response.json()) as GoogleCalendarListResponse;
  const items = data.items ?? [];

  return items.map((cal) => ({
    id: cal.id,
    summary: cal.summaryOverride ?? cal.summary ?? 'Calendário sem nome',
    primary: Boolean(cal.primary),
    accessRole: cal.accessRole ?? 'reader',
  }));
}

export async function syncSelectedCalendar(params: {
  instructorId: string;
  calendarId: string;
  providerToken: string;
}): Promise<SyncResult> {
  const { instructorId, calendarId, providerToken } = params;

  const now = Date.now();
  const timeMin = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(now + 60 * 24 * 60 * 60 * 1000).toISOString();

  const url = new URL(
    `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`
  );
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('showDeleted', 'true');

  const response = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${providerToken}` },
  });

  if (!response.ok) {
    throw new Error('Falha ao ler eventos do Google Calendar. Tenta reautenticar.');
  }

  const data = (await response.json()) as GoogleCalendarEventsResponse;
  const items = data.items ?? [];

  let syncedCount = 0;
  let cancelledCount = 0;

  for (const item of items) {
   
    const isCancelled = item.status === 'cancelled';

   if (isCancelled) {
      const { error: cancelError } = await supabase
        .from('calendar_events')
        .update({ status: 'cancelled', last_synced_at: new Date().toISOString() })
        .eq('source_calendar_id', calendarId)
        .eq('google_event_id', item.id);

      if (!cancelError) cancelledCount++;
      continue;
    }

    if (!item.start?.dateTime || !item.end?.dateTime) continue;

    const studentName = (item.summary ?? 'Aluno sem nome').trim();

    

    const normalized = studentName.toLowerCase();
    const { data: existingStudent, error: fetchStudentError } = await supabase
      .from('students')
      .select('id')
      .eq('source_calendar_id', calendarId)
      .eq('normalized_name', normalized)
      .limit(1)
      .maybeSingle();

    if (fetchStudentError) continue;

    let studentId = existingStudent?.id;

    if (!studentId) {
      const { data: newStudent, error: insertStudentError } = await supabase
        .from('students')
        .insert({
          source_calendar_id: calendarId,
          full_name: studentName,
          pilates_level: 'Foundation',
        })
        .select('id')
        .single();

      if (insertStudentError || !newStudent) continue;
      studentId = newStudent.id;
    }

    const { data: upsertedEvent, error: eventError } = await supabase
      .from('calendar_events')
      .upsert(
        {
          source_calendar_id: calendarId,
          google_event_id: item.id,
          student_id: studentId,
          raw_student_name: studentName,
          start_time: item.start.dateTime,
          end_time: item.end.dateTime,
          status: 'confirmed',
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: 'source_calendar_id,google_event_id' }
      )
      .select('id')
      .single();

    if (!eventError && upsertedEvent) {
      await supabase.from('session_notes').upsert(
        {
          calendar_event_id: upsertedEvent.id,
          student_id: studentId,
          instructor_id: instructorId,
        },
        { onConflict: 'calendar_event_id', ignoreDuplicates: true }
      );
      syncedCount++;
    }
  }

  await supabase
    .from('instructors')
    .update({
      selected_calendar_id: calendarId,
      last_synced_at: new Date().toISOString(),
    })
    .eq('id', instructorId);

  return { syncedCount, cancelledCount };
}
