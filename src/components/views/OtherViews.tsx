import { useState } from 'react'
import type { Land, LandTask } from '@/types/crm'
import { safeJsonParse, formatDateBr } from '@/lib/formatters'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Users2,
  Handshake,
  CalendarCheck2,
  FileSpreadsheet,
  MapPin,
  Phone,
  Mail,
  Building,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

export function OwnersView({
  lands,
  onSelectLand,
}: {
  lands: Land[]
  onSelectLand: (land: Land) => void
}) {
  // Consolidar proprietários cadastrados nos terrenos
  const ownersMap = new Map<string, { owner: any; lands: Land[] }>()

  lands.forEach((land) => {
    const list = safeJsonParse<any[]>(land.owners_data, [])
    list.forEach((o) => {
      const key = o.name?.trim().toLowerCase()
      if (key) {
        if (!ownersMap.has(key)) {
          ownersMap.set(key, { owner: o, lands: [land] })
        } else {
          ownersMap.get(key)!.lands.push(land)
        }
      }
    })
  })

  const uniqueOwners = Array.from(ownersMap.values())

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Users2 className="w-5 h-5 text-blue-600" />
          Carteira de Proprietários e Terrenistas ({uniqueOwners.length})
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Consolidação de pessoas físicas, holdings e famílias terrenistas vinculadas aos imóveis.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {uniqueOwners.map(({ owner, lands: oLands }, idx) => (
          <Card key={idx} className="border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-4 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 leading-tight">{owner.name}</span>
                <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100">
                  {oLands.length} {oLands.length === 1 ? 'área' : 'áreas'}
                </span>
              </div>
              {owner.document_id && (
                <CardDescription className="text-[11px] font-mono text-slate-400">
                  Doc: {owner.document_id}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="p-4 pt-1 space-y-2 text-xs">
              <div className="space-y-1 text-slate-600 text-[11px]">
                {owner.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400" /> {owner.phone}
                  </div>
                )}
                {owner.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-slate-400" /> {owner.email}
                  </div>
                )}
                {owner.address && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" /> {owner.address}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block mb-1">
                  Terrenos Vinculados:
                </span>
                <div className="space-y-1">
                  {oLands.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onSelectLand(l)}
                      className="w-full text-left p-1.5 rounded bg-slate-50 hover:bg-blue-50 text-[11px] text-slate-700 hover:text-blue-700 font-medium truncate block transition-colors"
                    >
                      {l.code} • {l.name} ({l.city})
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function PartnersView({
  lands,
  onSelectLand,
}: {
  lands: Land[]
  onSelectLand: (land: Land) => void
}) {
  const partnersMap = new Map<string, { partner: any; lands: Land[] }>()

  lands.forEach((land) => {
    if (land.has_partner) {
      const list = safeJsonParse<any[]>(land.partners_data, [])
      list.forEach((p) => {
        const key = p.partner_name?.trim().toLowerCase()
        if (key) {
          if (!partnersMap.has(key)) {
            partnersMap.set(key, { partner: p, lands: [land] })
          } else {
            partnersMap.get(key)!.lands.push(land)
          }
        }
      })
    }
  })

  const uniquePartners = Array.from(partnersMap.values())

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Handshake className="w-5 h-5 text-indigo-600" />
          Rede de Parceiros e Co-incorporadores ({uniquePartners.length})
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Parceiros imobiliários, engenharia e empresas com participação em negociações ativas.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {uniquePartners.map(({ partner, lands: pLands }, idx) => (
          <Card key={idx} className="border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-4 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 leading-tight">
                  {partner.partner_name}
                </span>
                <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100">
                  {pLands.length} {pLands.length === 1 ? 'área' : 'áreas'}
                </span>
              </div>
              {partner.partner_type && (
                <CardDescription className="text-[11px] text-indigo-600 font-medium">
                  {partner.partner_type}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="p-4 pt-1 space-y-2 text-xs">
              <div className="space-y-1 text-slate-600 text-[11px]">
                {partner.contact_name && (
                  <div>
                    Contato: <strong>{partner.contact_name}</strong>
                  </div>
                )}
                {partner.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400" /> {partner.phone}
                  </div>
                )}
                {partner.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-slate-400" /> {partner.email}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block mb-1">
                  Áreas com Parceria:
                </span>
                <div className="space-y-1">
                  {pLands.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onSelectLand(l)}
                      className="w-full text-left p-1.5 rounded bg-slate-50 hover:bg-indigo-50 text-[11px] text-slate-700 hover:text-indigo-700 font-medium truncate block transition-colors"
                    >
                      {l.code} • {l.name}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function TasksView({
  tasks,
  onRefresh,
  onSelectLand,
  lands,
}: {
  tasks: LandTask[]
  onRefresh: () => Promise<void>
  onSelectLand: (land: Land) => void
  lands: Land[]
}) {
  const [filterType, setFilterType] = useState('all')

  const filteredTasks = tasks.filter((t) => {
    if (filterType === 'pending') return !t.is_completed
    if (filterType === 'completed') return t.is_completed
    return true
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-blue-600" />
            Tarefas, Prazos & Agenda ({tasks.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Lembretes de reuniões, visitas de campo, cobranças de cartório e prazos de análise.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={filterType === 'all' ? 'default' : 'outline'}
            onClick={() => setFilterType('all')}
            className="text-xs h-8"
          >
            Todas ({tasks.length})
          </Button>
          <Button
            size="sm"
            variant={filterType === 'pending' ? 'default' : 'outline'}
            onClick={() => setFilterType('pending')}
            className="text-xs h-8"
          >
            Pendentes ({tasks.filter((t) => !t.is_completed).length})
          </Button>
          <Button
            size="sm"
            variant={filterType === 'completed' ? 'default' : 'outline'}
            onClick={() => setFilterType('completed')}
            className="text-xs h-8"
          >
            Concluídas
          </Button>
        </div>
      </div>

      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl bg-white">
            <CalendarCheck2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Nenhuma tarefa encontrada para este filtro.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const linkedLand = lands.find((l) => l.id === task.land_id)
            return (
              <div
                key={task.id}
                className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {task.task_type}
                    </span>
                    <span
                      className={`text-xs font-semibold ${task.is_completed ? 'line-through text-slate-400' : 'text-slate-800'}`}
                    >
                      {task.title}
                    </span>
                  </div>
                  {task.description && (
                    <p className="text-xs text-slate-500 mt-1">{task.description}</p>
                  )}
                  {task.land_code_name && (
                    <button
                      onClick={() => linkedLand && onSelectLand(linkedLand)}
                      className="text-[11px] text-blue-600 hover:underline mt-1 block font-medium"
                    >
                      Terreno: {task.land_code_name}
                    </button>
                  )}
                </div>

                <div className="text-right text-xs shrink-0">
                  <div className="font-semibold text-slate-700">
                    {formatDateBr(task.due_date)} {task.due_time ? `às ${task.due_time}` : ''}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Resp: {task.assigned_to_name || 'Interno'}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export function ReportsView({
  lands,
  onSelectLand,
}: {
  lands: Land[]
  onSelectLand: (land: Land) => void
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600" />
          Relatórios & Auditoria da Carteira
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Resumos executivos para diretoria, comitê de novos negócios e construtores parceiros.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-slate-200 shadow-2xs bg-white p-4">
          <h3 className="font-bold text-sm text-slate-800 mb-2">Relatório Executivo de Landbank</h3>
          <p className="text-xs text-slate-500 mb-4">
            Resumo completo das áreas aptas para loteamento e incorporação vertical, com índices
            urbanísticos consolidados.
          </p>
          <div className="text-xs text-slate-700 space-y-1.5 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              Total de áreas ativas: <strong>{lands.filter((l) => !l.is_archived).length}</strong>
            </div>
            <div>
              Áreas com documentação 100% regular:{' '}
              <strong>{lands.filter((l) => !l.has_pending_documents).length}</strong>
            </div>
            <div>
              Áreas com estudos preliminares:{' '}
              <strong>{lands.filter((l) => l.estimated_building_potential).length}</strong>
            </div>
          </div>
        </Card>

        <Card className="border-slate-200 shadow-2xs bg-white p-4">
          <h3 className="font-bold text-sm text-slate-800 mb-2">Auditoria de Prazos e Validade</h3>
          <p className="text-xs text-slate-500 mb-4">
            Acompanhamento de certidões, pesquisas de preço regional e datas de atualização no
            cadastro.
          </p>
          <div className="text-xs text-slate-700 space-y-1.5 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              Terrenos atualizados nos últimos 30 dias: <strong>{lands.length}</strong>
            </div>
            <div>
              Imóveis com preço de referência regional calculado:{' '}
              <strong>{lands.filter((l) => l.reference_price).length}</strong>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
