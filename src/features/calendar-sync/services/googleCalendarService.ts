import { supabase } from '../../../lib/supabaseClient';
import type { GoogleCalendarOption } from '../../../types/googleCalendar';

interface GoogleCalendarEventItem {
  id: string;
  status?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export async function listAvailableCalendars(
  providerToken: string
): Promise<GoogleCalendarOption[]> {
  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList',
    {
      headers: {
        Authorization: `Bearer ${providerToken}`,
      },
    }
  );

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Token Google expirado. Clica em Reautenticar.');
    }
    throw new Error('Não foi possível listar os calendários Google.');
  }

  const data = (await response.json()) as {
    items?: Array<{
      id: string;
      summary: string;
      primary?: boolean;
      backgroundColor?: string;
      accessRole?: string;
    }>;
  };

  return (data.items ?? []).map((item) => ({
    id: item.id,
    summary: item.summary,
    primary: Boolean(item.primary),
    backgroundColor: item.backgroundColor,
    accessRole: item.accessRole ?? 'reader',
  }));
}

export async function syncSelectedCalendar(params: {
  instructorId: string;
  calendarId: string;
  providerToken: string;
}): Promise<{ syncedCount: number; cancelledCount: number }> {
  const { instructorId, calendarId, providerToken } = params;

  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setDate(now.getDate() - 7);
  timeMin.setHours(0, 0, 0, 0);

  const timeMax = new Date(now);
  timeMax.setDate(now.getDate() + 30);
  timeMax.setHours(23, 59, 59, 999);

  const url = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
  );
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('showDeleted', 'true');
  url.searchParams.set('timeMin', timeMin.toISOString());
  url.searchParams.set('timeMax', timeMax.toISOString());
  url.searchParams.set('maxResults', '250');

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${providerToken}`,
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Token Google expirado. Clica em Reautenticar para sincronizar.');
    }
    throw new Error(`Erro ao ler Google Calendar (${response.status}).`);
  }

  const payload = (await response.json()) as { items?: GoogleCalendarEventItem[] };
  const items = payload.items ?? [];

  let syncedCount = 0;
  let cancelledCount = 0;

  for (const item of items) {
    const isCancelled = item.status === 'cancelled';

    // 1. Handle cancellations FIRST (Google omits start/end dateTime on cancelled events)
    if (isCancelled) {
      const { error: cancelError } = await supabase
        .from('calendar_events')
        .update({ status: 'cancelled', last_synced_at: new Date().toISOString() })
        .eq('source_calendar_id', calendarId)
        .or(`google_event_id.eq.${item.id},google_event_id.like.${item.id}::%`);

      if (!cancelError) cancelledCount++;
      continue;
    }

    const startDateTime = item.start?.dateTime;
    const endDateTime = item.end?.dateTime;
    if (!startDateTime || !endDateTime) continue;

    // 2. Split the event title by "/" to extract each student name
    const rawTitle = (item.summary ?? 'Aluno sem nome').trim();
    const parsedNames = rawTitle
      .split('/')
      .map((name) => name.trim())
      .filter((name) => name.length > 0);

    const studentNames = parsedNames.length > 0 ? parsedNames : ['Aluno sem nome'];

    // 3. Upsert each student & create a linked calendar_events row for this session
    for (let idx = 0; idx < studentNames.length; idx++) {
      const studentName = studentNames[idx];
      const normalized = studentName.toLowerCase();
      const compositeEventId = `${item.id}::${idx}`;

      // Look up existing student by normalized name
      const { data: existingStudent, error: fetchError } = await supabase
        .from('students')
        .select('id')
        .eq('source_calendar_id', calendarId)
        .eq('normalized_name', normalized)
        .limit(1)
        .maybeSingle();

      if (fetchError) {
        console.error('Erro ao procurar aluno:', studentName, fetchError);
        continue;
      }

      let studentId = existingStudent?.id;

      // Create the student if they don't exist yet
      if (!studentId) {
        const { data: newStudent, error: insertError } = await supabase
          .from('students')
          .insert({
            source_calendar_id: calendarId,
            full_name: studentName,
            pilates_level: 'Foundation',
          })
          .select('id')
          .single();

        if (insertError || !newStudent) {
          console.error('Erro ao criar aluno:', studentName, insertError);
          throw new Error(
            `Não foi possível criar o aluno "${studentName}": ${insertError?.message ?? 'erro desconhecido'}`
          );
        }

        studentId = newStudent.id;
      }

      // Create/update the student's slot in this session
      const { data: upsertedEvent, error: eventError } = await supabase
        .from('calendar_events')
        .upsert(
          {
            source_calendar_id: calendarId,
            google_event_id: compositeEventId,
            student_id: studentId,
            raw_student_name: studentName,
            start_time: startDateTime,
            end_time: endDateTime,
            status: 'confirmed',
            last_synced_at: new Date().toISOString(),
          },
          { onConflict: 'source_calendar_id,google_event_id' }
        )
        .select('id')
        .single();

      if (eventError || !upsertedEvent) {
        console.error('Erro ao guardar aula:', studentName, eventError);
        continue;
      }

      // Ensure session_notes row exists for attendance & observations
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

  return { syncedCount, cancelledCount };
}