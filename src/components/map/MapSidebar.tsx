// Painel lateral "Terrenos no Mapa" — contagem, filtros e ficha rápida
import { useEffect, useMemo, useState } from 'react'
import { Search, X, FileText, ChevronRight, FileDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { Stage, Land } from '@/types/crm'
import type { GeoFeatureRecord, GeoFileRecord } from '@/types/geo'
import { formatCurrency, formatArea } from '@/lib/formatters'

interface MapSidebarProps {
  lands: Land[]
  stages: Stage[]
  features: GeoFeatureRecord[]
  files: GeoFileRecord[]
  canEdit: boolean
  onSelectLand: (land: Land) => void
  onToggleFileVisibility: (file: GeoFileRecord) => void
  onLinkFile: (file: GeoFileRecord, landId: string) => void
  onDeleteFile: (file: GeoFileRecord) => void
  onExportFile: (file: GeoFileRecord) => void
  onEditFeature?: (feature: GeoFeatureRecord) => void
  onDeleteFeature?: (feature: GeoFeatureRecord) => void
}

export function MapSidebar({
  lands,
  stages,
  features,
  files,
  canEdit,
  onSelectLand,
  onToggleFileVisibility,
  onLinkFile,
  onDeleteFile,
  onExportFile,
  onEditFeature,
  onDeleteFeature,
}: MapSidebarProps) {
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState<string>('all')
  const [cityFilter, setCityFilter] = useState<string>('all')
  const [expandedLand, setExpandedLand] = useState<string | null>(null)

  const cities = useMemo(
    () => Array.from(new Set(lands.map((l) => l.city).filter(Boolean))).sort(),
    [lands],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return lands.filter((l) => {
      if (stageFilter !== 'all' && l.stage_id !== stageFilter) return false
      if (cityFilter !== 'all' && l.city !== cityFilter) return false
      if (q) {
        const hay = `${l.code} ${l.name} ${l.city} ${l.address || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [lands, query, stageFilter, cityFilter])

  const stageById = useMemo(() => {
    const m: Record<string, Stage> = {}
    for (const s of stages) m[s.id] = s
    return m
  }, [stages])

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 w-80 shrink-0">
      {/* Cabeçalho */}
      <div className="p-3 border-b border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">Terrenos no Mapa</h2>
          <Badge variant="secondary" className="text-xs">
            {filtered.length} de {lands.length}
          </Badge>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome, código ou cidade…"
            className="h-8 text-xs pl-8"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Etapa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as etapas</SelectItem>
              {stages.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Cidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as cidades</SelectItem>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Lista de terrenos */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-500">
            Nenhum terreno encontrado com estes filtros.
          </div>
        )}
        {filtered.map((land) => {
          const stage = stageById[land.stage_id]
          const landFeatures = features.filter((f) => f.land_id === land.id)
          const landFiles = files.filter((f) => f.land_id === land.id)
          const expanded = expandedLand === land.id
          return (
            <div key={land.id} className="border-b border-slate-100">
              <button
                onClick={() => onSelectLand(land)}
                className="w-full text-left px-3 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 group"
              >
                <span
                  className="mt-1 w-2.5 h-2.5 rounded-full shrink-0 border border-white shadow"
                  style={{ backgroundColor: stage?.color || '#94a3b8' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-slate-500">{land.code}</span>
                    {landFeatures.length > 0 && (
                      <Badge variant="outline" className="text-[9px] px-1 py-0">
                        {landFeatures.length} geometria{landFeatures.length > 1 ? 's' : ''}
                      </Badge>
                    )}
                    {landFiles.length > 0 && (
                      <Badge variant="outline" className="text-[9px] px-1 py-0">
                        <FileDown className="w-2.5 h-2.5 mr-0.5" />
                        {landFiles.length}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-800 truncate">{land.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {land.city}
                    {land.total_area ? ` • ${formatArea(land.total_area)}` : ''}
                  </div>
                </div>
                <ChevronRight
                  className={cn(
                    'w-4 h-4 text-slate-300 mt-1 transition-transform',
                    expanded && 'rotate-90',
                  )}
                />
              </button>

              {expanded && (
                <div className="px-3 pb-3 space-y-2 bg-slate-50/60">
                  {/* Ficha rápida */}
                  <div className="text-[11px] text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Código</span>
                      <span className="font-mono">{land.code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Cidade</span>
                      <span className="truncate max-w-[120px]">{land.city || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Endereço</span>
                      <span className="truncate max-w-[120px]">{land.address || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Área total</span>
                      <span>{land.total_area ? formatArea(land.total_area) : '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Área aproveitável</span>
                      <span>{land.usable_area ? formatArea(land.usable_area) : '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Responsável</span>
                      <span className="truncate max-w-[120px]">{land.responsible_name || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Etapa</span>
                      <span style={{ color: stage?.color || undefined }} className="font-medium">
                        {stage?.name || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Valor total</span>
                      <span>{land.total_price ? formatCurrency(land.total_price) : '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Situação</span>
                      <span>{land.next_action || 'Sem pendências registradas'}</span>
                    </div>
                  </div>

                  {/* Documentos anexados (contagem via fetch sob demanda) */}
                  <LandDocumentsCount landId={land.id} />

                  {/* Botão cadastro completo */}
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full h-7 text-[11px]"
                    onClick={() => onSelectLand(land)}
                  >
                    Abrir cadastro completo
                    <ChevronRight className="w-3 h-3 ml-1" />
                  </Button>

                  {/* Geometrias do terreno */}
                  {landFeatures.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                        Áreas delimitadas
                      </div>
                      {landFeatures.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between text-[11px] bg-white rounded border border-slate-200 px-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-700">
                              {f.label || f.geom_type}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {f.geom_type}
                              {f.area_sqm
                                ? ` • ${Math.round(f.area_sqm).toLocaleString('pt-BR')} m²`
                                : ''}
                            </div>
                          </div>
                          {canEdit && (
                            <div className="flex gap-1">
                              {onEditFeature && (
                                <button
                                  onClick={() => onEditFeature(f)}
                                  className="text-blue-600 hover:text-blue-800 text-[10px]"
                                  title="Editar"
                                >
                                  editar
                                </button>
                              )}
                              {onDeleteFeature && (
                                <button
                                  onClick={() => onDeleteFeature(f)}
                                  className="text-red-500 hover:text-red-700 text-[10px]"
                                  title="Excluir"
                                >
                                  excluir
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Arquivos geográficos vinculados */}
                  {canEdit &&
                    landFiles.map((file) => (
                      <FileRow
                        key={file.id}
                        file={file}
                        lands={lands}
                        canEdit={canEdit}
                        onToggleFileVisibility={onToggleFileVisibility}
                        onLinkFile={onLinkFile}
                        onDeleteFile={onDeleteFile}
                        onExportFile={onExportFile}
                      />
                    ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Contagem de documentos do terreno (busca sob demanda quando expandido)
function LandDocumentsCount({ landId }: { landId: string }) {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    import('@/services/crmService').then(({ documentsService }) => {
      documentsService
        .listByLand(landId)
        .then((docs) => !cancelled && setCount(docs.length))
        .catch(() => !cancelled && setCount(0))
    })
    return () => {
      cancelled = true
    }
  }, [landId])

  return (
    <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
      <FileText className="w-3 h-3 text-slate-400" />
      <span>
        {count === null
          ? 'Carregando documentos…'
          : `${count} documento${count === 1 ? '' : 's'} anexado${count === 1 ? '' : 's'}`}
      </span>
    </div>
  )
}

// Linha de arquivo geográfico com ações (ligar/desligar, vincular, exportar, excluir)
function FileRow({
  file,
  lands,
  canEdit,
  onToggleFileVisibility,
  onLinkFile,
  onDeleteFile,
  onExportFile,
}: {
  file: GeoFileRecord
  lands: Land[]
  canEdit: boolean
  onToggleFileVisibility: (file: GeoFileRecord) => void
  onLinkFile: (file: GeoFileRecord, landId: string) => void
  onDeleteFile: (file: GeoFileRecord) => void
  onExportFile: (file: GeoFileRecord) => void
}) {
  const [landTarget, setLandTarget] = useState<string>(file.land_id || '')

  return (
    <div className="bg-white rounded border border-slate-200 px-2 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-700 truncate">{file.name}</div>
          <div className="text-[10px] text-slate-400">
            {(file.source_format || 'arquivo').toUpperCase()} • {file.feature_count || 0} elemento
            {file.feature_count === 1 ? '' : 's'}
          </div>
        </div>
        <button
          onClick={() => onToggleFileVisibility(file)}
          className={cn(
            'text-[10px] px-1.5 py-0.5 rounded border',
            file.is_visible
              ? 'bg-blue-50 border-blue-200 text-blue-700'
              : 'bg-slate-50 border-slate-200 text-slate-500',
          )}
        >
          {file.is_visible ? 'visível' : 'oculto'}
        </button>
      </div>
      <div className="flex items-center gap-1">
        <Select
          value={landTarget || 'none'}
          onValueChange={(v) => setLandTarget(v === 'none' ? '' : v)}
        >
          <SelectTrigger className="h-6 text-[10px] flex-1">
            <SelectValue placeholder="Vincular a terreno…" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Sem vínculo</SelectItem>
            {lands.map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.code} — {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-1.5 text-[10px]"
          onClick={() => onLinkFile(file, landTarget)}
          disabled={!canEdit}
        >
          salvar vínculo
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onExportFile(file)}
          className="text-[10px] text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
        >
          <FileDown className="w-3 h-3" /> exportar KML
        </button>
        <button
          onClick={() => onDeleteFile(file)}
          className="text-[10px] text-red-500 hover:text-red-700 flex items-center gap-0.5"
        >
          <X className="w-3 h-3" /> excluir arquivo
        </button>
      </div>
    </div>
  )
}
