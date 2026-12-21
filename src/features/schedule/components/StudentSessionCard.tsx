import { useState, useEffect } from 'react';
import { Check, FileText, ShieldAlert, User, X } from 'lucide-react';
import type {
  AttendanceStatus,
  CalendarEventRow,
  PilatesLevel,
} from '../../../types/database';

interface StudentSessionCardProps {
  eventRow: CalendarEventRow;
  onOpenProfile: (studentId: string) => void;
  onSetAttendance: (eventRow: CalendarEventRow, status: AttendanceStatus) => void;
  onSaveNote: (eventRow: CalendarEventRow, text: string) => Promise<boolean>;
}

const LEVEL_BADGE_STYLES: Record<PilatesLevel, string> = {
  Foundation: 'bg-gray-200 text-gray-800',
  Beginner: 'bg-emerald-100 text-emerald-900',
  Intermediate: 'bg-blue-100 text-blue-900',
  Advanced: 'bg-orange-100 text-orange-900',
};

export function StudentSessionCard({
  eventRow,
  onOpenProfile,
  onSetAttendance,
  onSaveNote,
}: StudentSessionCardProps) {
  const student = eventRow.students;
  const note = eventRow.session_notes[0];
  const isCancelled = eventRow.status === 'cancelled';

  const [draftNote, setDraftNote] = useState(note?.note_text ?? '');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDraftNote(note?.note_text ?? '');
  }, [note?.note_text]);

  const handleSave = async () => {
    if (draftNote === (note?.note_text ?? '') || isSavingNote) return;
    setIsSavingNote(true);
    const ok = await onSaveNote(eventRow, draftNote);
    setIsSavingNote(false);
    if (ok) {
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    }
  };

  if (isCancelled) {
    return (
      <article className="bg-red-50/70 border border-red-200 rounded-2xl p-4 flex items-center justify-between opacity-85">
        <div>
          <p className="font-semibold text-sm line-through text-red-900">{student.full_name}</p>
          <span className="text-[11px] font-bold uppercase text-red-700">
            Cancelado no Google Calendar
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenProfile(student.id)}
          className="h-11 px-3 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-900"
        >
          Ficha
        </button>
      </article>
    );
  }

  const noteInputId = `note-input-${eventRow.id}`;

  return (
    <article className="bg-linenSurface border border-linenBorder rounded-2xl p-4 space-y-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-base text-charcoal">{student.full_name}</h3>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                LEVEL_BADGE_STYLES[student.pilates_level]
              }`}
            >
              {student.pilates_level}
            </span>
          </div>
          <p className="text-xs text-slateMuted mt-0.5 tabular-nums">
            {student.age ? `${student.age} anos` : 'Idade não definida'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenProfile(student.id)}
          aria-label={`Abrir perfil de ${student.full_name}`}
          className="h-11 px-3 rounded-xl bg-stoneBg border border-linenBorder text-xs font-semibold flex items-center gap-1.5 shrink-0 text-charcoal"
        >
          <User className="w-3.5 h-3.5 text-studioSage" aria-hidden="true" />
          Perfil
        </button>
      </div>

      {student.permanent_health_alerts && (
        <div
          role="note"
          aria-label="Alerta permanente de saúde"
          className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs font-medium leading-snug">{student.permanent_health_alerts}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1" role="group" aria-label="Registo de presença">
        <button
          type="button"
          onClick={() => onSetAttendance(eventRow, 'present')}
          aria-pressed={note?.attendance_status === 'present'}
          className={`h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 border transition ${
            note?.attendance_status === 'present'
              ? 'bg-studioSage text-white border-studioSage shadow-sm'
              : 'bg-stoneBg text-charcoal border-linenBorder'
          }`}
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          Presente
        </button>

        <button
          type="button"
          onClick={() => onSetAttendance(eventRow, 'absent')}
          aria-pressed={note?.attendance_status === 'absent'}
          className={`h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 border transition ${
            note?.attendance_status === 'absent'
              ? 'bg-red-700 text-white border-red-700 shadow-sm'
              : 'bg-stoneBg text-charcoal border-linenBorder'
          }`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
          Falta
        </button>
      </div>

      <div className="pt-1">
        <div className="flex items-center justify-between mb-1">
          <label
            htmlFor={noteInputId}
            className="text-[11px] font-semibold text-slateMuted flex items-center gap-1"
          >
            <FileText className="w-3 h-3" aria-hidden="true" />
            Observação desta sessão
          </label>
          {savedFeedback && (
            <span className="text-[11px] font-semibold text-studioSage" aria-live="polite">
              Guardado
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            id={noteInputId}
            type="text"
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            onBlur={() => void handleSave()}
            placeholder="Ex: Boa estabilidade no Footwork..."
            className="flex-1 h-11 px-3 rounded-xl bg-stoneBg border border-linenBorder text-xs text-charcoal focus:outline-none focus:border-studioSage"
          />
          <button
            type="button"
            disabled={isSavingNote}
            onClick={() => void handleSave()}
            className="h-11 px-3.5 rounded-xl bg-charcoal text-white text-xs font-semibold disabled:opacity-50"
          >
            {isSavingNote ? '...' : 'Guardar'}
          </button>
        </div>
      </div>
    </article>
  );
}