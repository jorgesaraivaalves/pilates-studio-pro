import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { GroupedSession } from '../../../types/database';

interface SessionListProps {
  selectedDate: Date;
  sessions: GroupedSession[];
  isLoading: boolean;
  onChangeDate: (newDate: Date) => void;
  onSelectSession: (sessionKey: string) => void;
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

const formatDateHeader = (date: Date) =>
  date.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });

export function SessionList({
  selectedDate,
  sessions,
  isLoading,
  onChangeDate,
  onSelectSession,
}: SessionListProps) {
  return (
    <div className="p-4 space-y-4">
      <nav
        aria-label="Navegação por dia"
        className="flex items-center justify-between bg-linenSurface border border-linenBorder rounded-2xl p-2"
      >
        <button
          type="button"
          onClick={() => onChangeDate(new Date(selectedDate.getTime() - 86400000))}
          aria-label="Dia anterior"
          className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-stoneBg"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="text-center">
          <p className="font-bold text-sm capitalize text-charcoal">
            {formatDateHeader(selectedDate)}
          </p>
          <button
            type="button"
            onClick={() => onChangeDate(new Date())}
            className="text-[11px] font-semibold text-studioSage py-0.5 px-2"
          >
            Voltar a Hoje
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChangeDate(new Date(selectedDate.getTime() + 86400000))}
          aria-label="Dia seguinte"
          className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-stoneBg"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </nav>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="A carregar sessões">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="h-28 rounded-2xl bg-linenSurface border border-linenBorder animate-pulse"
            />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-linenSurface border border-linenBorder rounded-2xl p-6 text-center space-y-2">
          <Calendar className="w-8 h-8 text-slateMuted mx-auto opacity-60" aria-hidden="true" />
          <p className="font-semibold text-sm text-charcoal">Sem aulas agendadas neste dia</p>
          <p className="text-xs text-slateMuted">
            Verifica se selecionaste o calendário certo nas definições ou clica em Sincronizar.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((sess) => {
            const activeStudents = sess.items.filter((i) => i.status === 'confirmed');
            const healthAlerts = activeStudents.filter(
              (i) => Boolean(i.students.permanent_health_alerts)
            );

            return (
              <button
                key={sess.key}
                type="button"
                onClick={() => onSelectSession(sess.key)}
                className="w-full text-left bg-linenSurface border border-linenBorder rounded-2xl p-4 shadow-sm active:scale-[0.99] transition space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-base tabular-nums text-charcoal">
                    <Clock className="w-4 h-4 text-studioSage" aria-hidden="true" />
                    <span>
                      {formatTime(sess.start)} – {formatTime(sess.end)}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-stoneBg border border-linenBorder text-xs font-semibold text-charcoal">
                    {activeStudents.length} {activeStudents.length === 1 ? 'aluno' : 'alunos'}
                  </span>
                </div>

                {healthAlerts.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-amber-950">
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 mt-0.5 text-amber-700"
                      aria-hidden="true"
                    />
                    <div className="text-xs">
                      <span className="font-bold">
                        {healthAlerts.length}{' '}
                        {healthAlerts.length === 1 ? 'alerta de saúde' : 'alertas de saúde'}:
                      </span>{' '}
                      {healthAlerts.map((a) => a.students.full_name).join(', ')}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {activeStudents.map((st) => {
                    const status = st.session_notes[0]?.attendance_status ?? 'pending';
                    const pebbleClass =
                      status === 'present'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : status === 'absent'
                          ? 'bg-red-100 text-red-900 border-red-300'
                          : 'bg-stoneBg text-slateMuted border-linenBorder';

                    return (
                      <span
                        key={st.id}
                        className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${pebbleClass}`}
                      >
                        {st.students.full_name}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
