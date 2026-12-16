export interface GoogleCalendarOption {
  id: string;
  summary: string;
  primary: boolean;
  accessRole: string;
}

export interface GoogleCalendarListItemRaw {
  id: string;
  summary?: string;
  summaryOverride?: string;
  primary?: boolean;
  accessRole?: string;
}

export interface GoogleCalendarListResponse {
  items?: GoogleCalendarListItemRaw[];
}

export interface GoogleCalendarEventRaw {
  id: string;
  summary?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export interface GoogleCalendarEventsResponse {
  items?: GoogleCalendarEventRaw[];
}

export interface SyncResult {
  syncedCount: number;
  cancelledCount: number;
}
