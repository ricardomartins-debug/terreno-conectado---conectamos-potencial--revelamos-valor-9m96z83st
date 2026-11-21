// Modal "Tipologias e Estoque Mensal" — Etapa 1 do "Mercado v2".
// Mostra as tipologias (nome, dormitórios, área) de um empreendimento e o
// estoque/preço por mês de cada uma, lendo de development_typologies e
// development_typology_monthly. Somente leitura (dados brutos — os KPIs são
// calculados na Etapa 2).
import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Archive, Layers } from 'lucide-react'
import type { Development, TypologyMonthlyRecord, TypologyRecord } from '@/types/market'
import { typologyService, typologyMonthlyService } from '@/services/typologyService'
import { formatCurrency } from '@/lib/formatters'

interface TypologiesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  development: Development | null
}

const MONTH_LABELS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

function formatMonthLabel(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return `${MONTH_LABELS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`
}

function formatArea(area?: number): string {
  if (!area || area <= 0) return '—'
  return `${area.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m²`
}

export function TypologiesDialog({ open, onOpenChange, development }: TypologiesDialogProps) {
  const [loading, setLoading] = useState(false)
  const [typologies, setTypologies] = useState<TypologyRecord[]>([])
  const [monthlyByTyp, setMonthlyByTyp] = useState<Record<string, TypologyMonthlyRecord[]>>({})

  useEffect(() => {
    if (!open || !development) return
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const typs = await typologyService.list(development.id, true)
        const active = typs.filter((t) => !t.is_archived)
        const pairs = await Promise.all(
          active.map(async (t) => [t.id, await typologyMonthlyService.list(t.id, false)] as const),
        )
        if (cancelled) return
        setTypologies(active)
        setMonthlyByTyp(Object.fromEntries(pairs))
      } catch (e) {
        console.error('Falha ao carregar tipologias', e)
        if (!cancelled) {
          setTypologies([])
          setMonthlyByTyp({})
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, development])

  const archivedCount = typologies.filter((t) => t.is_archived).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5" />
            Tipologias — {development?.name || ''}
          </DialogTitle>
          <DialogDescription>
            Planta por tipologia e estoque/preço por mês (dados brutos da tabela de vendas).
            Derivados (R$/m², VSO, deságio) são calculados na análise de mercado.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 -mx-2 px-2">
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando…</p>
          ) : typologies.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma tipologia registrada. Importe a tabela de vendas deste empreendimento para
              preencher automaticamente.
            </p>
          ) : (
            <div className="space-y-6 py-2">
              {typologies.map((typ) => {
                const monthly = monthlyByTyp[typ.id] || []
                return (
                  <div key={typ.id} className="rounded-lg border">
                    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
                      <span className="font-medium text-sm">{typ.name}</span>
                      {typ.dormitorios ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.dormitorios} dorm.
                        </Badge>
                      ) : null}
                      {typ.suites ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.suites} suíte{typ.suites > 1 ? 's' : ''}
                        </Badge>
                      ) : null}
                      {typ.vagas ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.vagas} vaga{typ.vagas > 1 ? 's' : ''}
                        </Badge>
                      ) : null}
                      <Badge variant="outline" className="text-xs">
                        {formatArea(typ.area_coberta)}
                        {typ.area_origem === 'total' ? ' (total)' : ' (coberta)'}
                      </Badge>
                      {typ.area_varanda && typ.area_varanda > 0 ? (
                        <Badge variant="outline" className="text-xs">
                          varanda {formatArea(typ.area_varanda)}
                        </Badge>
                      ) : null}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {typ.unidades_total || 0} un.
                      </span>
                    </div>

                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-28">Mês</TableHead>
                          <TableHead className="text-right">Preço tabela</TableHead>
                          <TableHead className="text-right">Ticket líq.</TableHead>
                          <TableHead className="text-right">Estoque</TableHead>
                          <TableHead className="text-right">Vendas</TableHead>
                          <TableHead className="text-right">Lançadas</TableHead>
                          <TableHead className="text-right">Distratos</TableHead>
                          <TableHead>Fonte</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthly.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} className="text-center text-muted-foreground">
                              Sem registros mensais
                            </TableCell>
                          </TableRow>
                        ) : (
                          monthly.map((m) => (
                            <TableRow key={m.id}>
                              <TableCell className="font-medium">
                                {formatMonthLabel(m.mes_referencia)}
                                {m.is_archived ? (
                                  <span
                                    className="ml-1 inline-flex items-center text-muted-foreground"
                                    title={m.archived_reason || 'Arquivado'}
                                  >
                                    <Archive className="h-3 w-3" />
                                  </span>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-right">
                                {m.preco_tabela ? formatCurrency(m.preco_tabela) : '—'}
                              </TableCell>
                              <TableCell className="text-right">
                                {m.ticket_liquido ? formatCurrency(m.ticket_liquido) : '—'}
                              </TableCell>
                              <TableCell className="text-right">{m.estoque ?? 0}</TableCell>
                              <TableCell className="text-right">{m.vendas_mes ?? 0}</TableCell>
                              <TableCell className="text-right">{m.lancadas_mes ?? 0}</TableCell>
                              <TableCell className="text-right">{m.distratos_mes ?? 0}</TableCell>
                              <TableCell className="max-w-40 truncate text-xs text-muted-foreground">
                                {m.source_file_name || '—'}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )
              })}

              {archivedCount > 0 ? (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Archive className="h-3 w-3" />
                  {archivedCount} tipologia(s) arquivada(s) preservada(s) no histórico.
                </p>
              ) : null}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
