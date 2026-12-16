import { Check, LogOut, X } from 'lucide-react';
import type { GoogleCalendarOption } from '../../../types/googleCalendar';

interface CalendarSettingsModalProps {
  isOpen: boolean;
  canClose: boolean;
  userEmail: string | undefined;
  selectedCalendarId: string | null | undefined;
  calendars: GoogleCalendarOption[];
  onClose: () => void;
  onSelectCalendar: (calendar: GoogleCalendarOption) => void;
  onLogout: () => void;
}

export function CalendarSettingsModal({
  isOpen,
  canClose,
  userEmail,
  selectedCalendarId,
  calendars,
  onClose,
  onSelectCalendar,
  onLogout,
}: CalendarSettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendar-settings-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
    >
      <div className="w-full max-w-[430px] bg-linenSurface rounded-t-3xl p-5 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 id="calendar-settings-title" className="font-bold text-lg text-charcoal">
            Configurar Calendário
          </h2>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar configurações"
              className="w-10 h-10 rounded-full bg-stoneBg flex items-center justify-center text-charcoal"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="text-xs text-slateMuted leading-relaxed">
          Escolhe o calendário Google de onde a aplicação vai ler as sessões (podes usar um calendário de testes agora e trocar para o oficial do estúdio mais tarde).
        </p>

        <div className="space-y-2">
          {calendars.length === 0 ? (
            <div className="p-4 rounded-xl bg-stoneBg text-xs text-slateMuted text-center">
              Nenhum calendário carregado. Clica em Reautenticar no topo se a sessão expirou.
            </div>
          ) : (
            calendars.map((cal) => {
              const isSelected = cal.id === selectedCalendarId;
              return (
                <button
                  key={cal.id}
                  type="button"
                  onClick={() => onSelectCalendar(cal)}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between transition ${
                    isSelected
                      ? 'border-studioSage bg-studioSage/10'
                      : 'border-linenBorder bg-stoneBg hover:bg-linenBorder/30'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-sm text-charcoal">{cal.summary}</p>
                    <p className="text-[11px] text-slateMuted">Permissão: {cal.accessRole}</p>
                  </div>
                  {isSelected && (
                    <Check className="w-5 h-5 text-studioSage shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-linenBorder flex justify-between items-center">
          <span className="text-xs text-slateMuted truncate max-w-[210px]">{userEmail}</span>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-3 rounded-xl text-xs font-semibold text-red-700 bg-red-50 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Terminar Sessão
          </button>
        </div>
      </div>
    </div>
  );
}
