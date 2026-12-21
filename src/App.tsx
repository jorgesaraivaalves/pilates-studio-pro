import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, MessageCircle, RefreshCw, Settings } from 'lucide-react';
import { useInstructorAuth } from './features/auth/hooks/useInstructorAuth';
import { LoginScreen } from './features/auth/components/LoginScreen';
import { CalendarSettingsModal } from './features/auth/components/CalendarSettingsModal';
import { useStudioSchedule } from './features/schedule/hooks/useStudioSchedule';
import { SessionList } from './features/schedule/components/SessionList';
import { StudentSessionCard } from './features/schedule/components/StudentSessionCard';
import { StudentProfileSheet } from './features/students/components/StudentProfileSheet';
import type { StudentHistoryEntry } from './types/database';
import type { GoogleCalendarOption } from './types/googleCalendar';

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

const formatDateHeader = (date: Date) =>
  date.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });

export default function App() {
  const {
    session,
    providerToken,
    profile,
    setProfile,
    availableCalendars,
    isInitializing,
    authError,
    fetchCalendars,
    selectCalendar,
    signInWithGoogle,
    signOut,
  } = useInstructorAuth();

  const {
    selectedDate,
    setSelectedDate,
    events,
    groupedSessions,
    loadingEvents,
    syncing,
    syncMessage,
    scheduleError,
    triggerSync,
    updateAttendance,
    saveSessionNote,
    fetchStudentHistory,
    saveStudentProfile,
  } = useStudioSchedule({
    instructorId: session?.user.id,
    calendarId: profile?.selected_calendar_id,
    providerToken,
    onSyncCompleted: (isoTimestamp) =>
      setProfile((prev) => (prev ? { ...prev, last_synced_at: isoTimestamp } : null)),
  });

  const [showCalendarSettings, setShowCalendarSettings] = useState(false);
  const [activeSessionKey, setActiveSessionKey] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentHistory, setStudentHistory] = useState<StudentHistoryEntry[]>([]);

  const initialAutoSyncDone = useRef(false);

  useEffect(() => {
    if (!profile || initialAutoSyncDone.current) return;
    initialAutoSyncDone.current = true;

    if (!profile.selected_calendar_id) {
      void fetchCalendars();
      setShowCalendarSettings(true);
    } else if (providerToken) {
      void triggerSync(profile.selected_calendar_id, true);
    }
  }, [profile, providerToken, fetchCalendars, triggerSync]);

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-charcoal flex items-center justify-center text-white text-sm">
        A iniciar Pilates Studio Pro...
      </div>
    );
  }

  if (!session) {
    return <LoginScreen error={authError} onLogin={() => void signInWithGoogle()} />;
  }

  const activeSession = groupedSessions.find((s) => s.key === activeSessionKey) ?? null;
  const activeStudent =
    events.find((e) => e.students.id === selectedStudentId)?.students ?? null;
  const bannerError = scheduleError ?? authError;

  const handleOpenSettings = () => {
    void fetchCalendars();
    setShowCalendarSettings(true);
  };

  const handleCalendarChosen = async (cal: GoogleCalendarOption) => {
    const ok = await selectCalendar(cal);
    if (ok) {
      setShowCalendarSettings(false);
      await triggerSync(cal.id, false);
    }
  };

  const handleOpenStudentProfile = async (studentId: string) => {
    setSelectedStudentId(studentId);
    const history = await fetchStudentHistory(studentId);
    setStudentHistory(history);
  };

  const handleShareWhatsApp = (sessionToShare: typeof activeSession) => {
    if (!sessionToShare) return;

    const dateLabel = formatDateHeader(selectedDate);
    const timeLabel = `${formatTime(sessionToShare.start)} – ${formatTime(sessionToShare.end)}`;

    const lines = sessionToShare.items
      .filter((item) => item.status === 'confirmed')
      .map((item) => {
        const status = item.session_notes[0]?.attendance_status ?? 'pending';
        const icon =
          status === 'present' ? '✅ Presente' : status === 'absent' ? '❌ Falta' : '⏳ Pendente';
        return `• ${item.students.full_name}: ${icon}`;
      });

    const message = [
      `*Pilates Studio Pro — Resumo da Aula*`,
      `📅 ${dateLabel} | ${timeLabel}`,
      '',
      ...lines,
    ].join('\n');

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen bg-charcoal flex justify-center">
      <div className="w-full max-w-[430px] bg-stoneBg min-h-screen flex flex-col relative text-charcoal shadow-2xl">
        <header className="sticky top-0 z-20 bg-linenSurface/95 backdrop-blur border-b border-linenBorder px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-bold text-base tracking-tight">Pilates Studio Pro</h1>
              <p className="text-[11px] text-slateMuted truncate max-w-[190px]">
                {profile?.selected_calendar_name ?? 'Selecionar calendário...'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void triggerSync()}
                disabled={syncing || !profile?.selected_calendar_id}
                className="h-10 px-3 rounded-xl bg-studioSage text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {syncing ? 'A ler...' : 'Sincronizar'}
              </button>

              <button
                type="button"
                onClick={handleOpenSettings}
                aria-label="Configurar Calendário"
                className="w-10 h-10 rounded-xl border border-linenBorder bg-stoneBg flex items-center justify-center text-charcoal"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {syncMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium"
            >
              {syncMessage}
            </div>
          )}

          {bannerError && (
            <div
              role="alert"
              className="mt-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-2"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="underline font-bold shrink-0"
              >
                Reautenticar
              </button>
            </div>
          )}
        </header>

        <main className="flex-1 pb-24">
          {!activeSession ? (
            <SessionList
              selectedDate={selectedDate}
              sessions={groupedSessions}
              isLoading={loadingEvents}
              onChangeDate={(date) => setSelectedDate(date)}
              onSelectSession={(key) => setActiveSessionKey(key)}
            />
          ) : (
            <section className="p-4 space-y-4" aria-label="Detalhe da sessão">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveSessionKey(null)}
                  className="h-11 px-3 -ml-2 rounded-xl flex items-center gap-1 text-sm font-semibold text-studioSage"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  Agenda
                </button>
                <div className="text-right">
                  <p className="font-bold text-sm tabular-nums">
                    {formatTime(activeSession.start)} – {formatTime(activeSession.end)}
                  </p>
                  <p className="text-[11px] text-slateMuted">
                    {formatDateHeader(selectedDate)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleShareWhatsApp(activeSession)}
                className="w-full h-11 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Partilhar Resumo no WhatsApp
              </button>

              <div className="space-y-3">
                {activeSession.items.map((item) => (
                  <StudentSessionCard
                    key={item.id}
                    eventRow={item}
                    onOpenProfile={(studentId) => void handleOpenStudentProfile(studentId)}
                    onSetAttendance={(row, status) => void updateAttendance(row, status)}
                    onSaveNote={(row, text) => saveSessionNote(row, text)}
                  />
                ))}
              </div>
            </section>
          )}
        </main>

        <StudentProfileSheet
          key={activeStudent?.id ?? 'closed-sheet'}
          student={activeStudent}
          history={studentHistory}
          onClose={() => setSelectedStudentId(null)}
          onSave={saveStudentProfile}
        />

        <CalendarSettingsModal
          isOpen={showCalendarSettings}
          canClose={Boolean(profile?.selected_calendar_id)}
          userEmail={session.user.email}
          selectedCalendarId={profile?.selected_calendar_id}
          calendars={availableCalendars}
          onClose={() => setShowCalendarSettings(false)}
          onSelectCalendar={(cal) => void handleCalendarChosen(cal)}
          onLogout={() => void signOut()}
        />
      </div>
    </div>
  );
}