// Aviso mostrado quando o usuário ainda não conectou a própria conta Google.
import { CalendarOff, ShieldCheck } from 'lucide-react'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { GOOGLE_CALENDAR_TOOLKIT } from '@/services/googleCalendarService'

export function AgendaConnectPrompt({ onConnected }: { onConnected?: () => void }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-xl mx-auto text-center">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto mb-4">
        <CalendarOff className="w-7 h-7 text-blue-600" />
      </div>
      <h3 className="text-base font-bold text-slate-900">Conecte sua agenda do Google</h3>
      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
        Veja os compromissos da sua conta Google aqui, junto com as tarefas do CRM, e crie eventos
        que vão direto para o seu Google Calendar. Cada usuário conecta a própria conta — a conexão
        vale só para você.
      </p>
      <div className="mt-5 flex justify-center" onClick={onConnected}>
        <ConnectorButton toolkit={GOOGLE_CALENDAR_TOOLKIT} name="Google Calendar" />
      </div>
      <p className="text-[11px] text-slate-400 mt-4 flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5" />
        Somente leitura e criação de eventos na sua agenda
      </p>
    </div>
  )
}
