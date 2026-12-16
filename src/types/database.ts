export type PilatesLevel = 'Foundation' | 'Beginner' | 'Intermediate' | 'Advanced';
export type AttendanceStatus = 'pending' | 'present' | 'absent';
export type EventSyncStatus = 'confirmed' | 'cancelled';

export interface InstructorProfile {
  id: string;
  email: string;
  full_name: string;
  selected_calendar_id: string | null;
  selected_calendar_name: string | null;
  last_synced_at: string | null;
}

export interface Student {
  id: string;
  source_calendar_id: string;
  full_name: string;
  age: number | null;
  pilates_level: PilatesLevel;
  permanent_health_alerts: string | null;
}

export interface SessionNote {
  id: string;
  calendar_event_id: string;
  student_id: string;
  instructor_id: string | null;
  attendance_status: AttendanceStatus;
  note_text: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarEventRow {
  id: string;
  google_event_id: string;
  raw_student_name: string;
  start_time: string;
  end_time: string;
  status: EventSyncStatus;
  students: Student;
  session_notes: SessionNote[];
}

export interface GroupedSession {
  key: string;
  start: string;
  end: string;
  items: CalendarEventRow[];
}

export interface StudentHistoryEntry {
  id: string;
  note_text: string;
  attendance_status: AttendanceStatus;
  created_at: string;
  instructors: { full_name: string } | null;
  calendar_events: { start_time: string } | null;
}
