import { useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type {
  PilatesLevel,
  Student,
  StudentHistoryEntry,
} from '../../../types/database';

interface StudentProfileSheetProps {
  student: Student | null;
  history: StudentHistoryEntry[];
  onClose: () => void;
  onSave: (updated: Student) => Promise<boolean>;
}

const LEVELS: PilatesLevel[] = ['Foundation', 'Beginner', 'Intermediate', 'Advanced'];

export function StudentProfileSheet({
  student,
  history,
  onClose,
  onSave,
}: StudentProfileSheetProps) {
  const [age, setAge] = useState<string>(() => (student?.age ? String(student.age) : ''));
  const [level, setLevel] = useState<PilatesLevel>(student?.pilates_level ?? 'Foundation');
  const [alerts, setAlerts] = useState<string>(student?.permanent_health_alerts ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!student) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    const parsedAge = age.trim() ? Number.parseInt(age, 10) : null;
    const validAge = parsedAge && parsedAge > 0 && parsedAge < 120 ? parsedAge : null;

    const success = await onSave({
      ...student,
      age: validAge,
      pilates_level: level,
      permanent_health_alerts: alerts.trim() || null,
    });
    setIsSubmitting(false);

    if (success) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-sheet-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-[430px] bg-linenSurface rounded-t-3xl flex flex-col max-h-[90vh]"
      >
        <div className="p-4 border-b border-linenBorder flex items-center justify-between">
          <div>
            <h2 id="student-sheet-title" className="font-bold text-lg text-charcoal">
              {student.full_name}
            </h2>
            <p className="text-xs text-slateMuted">Ficha Técnica & Histórico</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha do aluno"
            className="w-10 h-10 rounded-full bg-stoneBg flex items-center justify-center text-charcoal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
            <label
              htmlFor="permanent-health-alerts"
              className="text-xs font-bold text-amber-950 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
              NOTAS PERMANENTES / ALERTAS DE SAÚDE
            </label>
            <textarea
              id="permanent-health-alerts"
              rows={3}
              value={alerts}
              onChange={(e) => setAlerts(e.target.value)}
              placeholder="Ex: Hérnia discal L4-L5, gravidez, pós-operatório..."
              className="w-full p-2.5 rounded-xl bg-white border border-amber-200 text-xs text-charcoal focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="student-age"
              className="text-xs font-bold text-slateMuted uppercase block"
            >
              Idade
            </label>
            <input
              id="student-age"
              type="number"
              inputMode="numeric"
              min={1}
              max={119}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="Ex: 38"
              className="w-full h-12 px-3.5 rounded-xl bg-stoneBg border border-linenBorder text-sm font-medium text-charcoal"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slateMuted uppercase">
              Nível de Pilates (Petty Form Guide)
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  aria-pressed={level === lvl}
                  className={`h-12 rounded-xl text-xs font-bold border transition ${
                    level === lvl
                      ? 'bg-studioSage text-white border-studioSage'
                      : 'bg-stoneBg text-charcoal border-linenBorder'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </fieldset>

          <section className="space-y-2.5 pt-2 border-t border-linenBorder">
            <h3 className="text-xs font-bold text-slateMuted uppercase">
              Histórico de Observações ({history.length})
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-slateMuted italic">
                Ainda sem observações registadas em aulas anteriores.
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-stoneBg border border-linenBorder space-y-1"
                  >
                    <div className="flex justify-between text-[11px] text-slateMuted">
                      <span>
                        {new Date(
                          entry.calendar_events?.start_time ?? entry.created_at
                        ).toLocaleDateString('pt-PT', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="font-semibold">
                        Instrutor(a): {entry.instructors?.full_name ?? 'Equipa'}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal leading-relaxed">{entry.note_text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="p-4 border-t border-linenBorder bg-linenSurface">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-13 py-3.5 rounded-2xl bg-studioSage text-white font-bold text-sm shadow-sm active:scale-[0.99] transition disabled:opacity-60"
          >
            {isSubmitting ? 'A guardar...' : 'Guardar Alterações do Perfil'}
          </button>
        </div>
      </form>
    </div>
  );
}
