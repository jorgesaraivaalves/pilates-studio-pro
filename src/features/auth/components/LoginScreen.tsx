import { Calendar } from 'lucide-react';

interface LoginScreenProps {
  error: string | null;
  onLogin: () => void;
}

export function LoginScreen({ error, onLogin }: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-charcoal flex justify-center">
      <main className="w-full max-w-[430px] bg-stoneBg min-h-screen flex flex-col justify-between p-6 text-charcoal">
        <div className="pt-12">
          <span className="inline-block px-3 py-1 rounded-full bg-studioSage/15 text-studioSage text-xs font-semibold tracking-wide uppercase mb-4">
            Pilates Studio Pro • Instrutores
          </span>
          <h1 className="text-3xl font-bold tracking-tight mb-3">
            Gestão simples das tuas aulas e alunos.
          </h1>
          <p className="text-slateMuted text-base leading-relaxed">
            Sincroniza automaticamente com o calendário partilhado do estúdio, consulta alertas de saúde e regista presenças entre sessões.
          </p>
        </div>

        <div className="space-y-4 pb-8">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          )}
          <button
            type="button"
            onClick={onLogin}
            className="w-full h-14 rounded-2xl bg-studioSage text-white font-semibold text-base shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studioSage"
          >
            <Calendar className="w-5 h-5" aria-hidden="true" />
            Entrar com Conta Google
          </button>
          <p className="text-xs text-center text-slateMuted">
            Acesso exclusivo de leitura ao calendário. Nenhuma alteração é feita no Google Calendar.
          </p>
        </div>
      </main>
    </div>
  );
}
