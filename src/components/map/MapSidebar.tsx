// Painel lateral "Terrenos Demarcados" — tema escuro flutuante sobre o mapa.
// Lista num fluxo único: terrenos do cadastro primeiro, depois desenhos e
// arquivos importados (badge KMZ). Toda a lógica de vínculo/exportação/exclusão
// é a mesma de antes — aqui muda apenas a apresentação.
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  X,
  Layers,
  MapPin,
  Ruler,
  Eye,
  Trash2,
  ChevronDown,
  FileText,
  FileDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { geoFileIdOf, parseLandGeometry } from './geoHelpers'
import { measureFeature } from '@/lib/geoMeasure'
import { formatArea, formatCurrency } from '@/lib/formatters'
import { formatMeters } from '@/services/geoImportExport'

import type { LandGeoAttachment } from '@/services/landGeoDocumentsService'

interface MapSidebarProps {
  lands: Land[]
  stages: Stage[]
  features: GeoFeatureRecord[]
  files: GeoFileRecord[]
  attachments?: LandGeoAttachment[]
  canEdit: boolean
  onClose: () => void
  onSelectLand: (land: Land) => void
  onNavigateToLand?: (land: Land) => void
  onToggleFileVisibility: (file: GeoFileRecord) => void
  onLinkFile: (file: GeoFileRecord, landId: string) => void
  onDeleteFile: (file: GeoFileRecord) => void
  onExportFile: (file: GeoFileRecord) => void
  onEditFeature?: (feature: GeoFeatureRecord) => void
  onDeleteFeature?: (feature: GeoFeatureRecord) => void
}

type PanelItem = {
  key: string
  kind: 'land' | 'draw' | 'import' | 'attachment'
  id: string
  name: string
  color: string
  areaSqm: number | null
  perimeterM: number | null
  origin: string | null
  isKmz: boolean
  land?: Land
  feature?: GeoFeatureRecord
  attachment?: LandGeoAttachment
}

// "3,43 ha (34.341,84 m²)"
function fmtHaM2(sqm: number): string {
  const ha = (sqm / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  const m2 = sqm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return `${ha} ha (${m2} m²)`
}

export function MapSidebar({
  lands,
  stages,
  features,
  files,
  attachments = [],
  canEdit,
  onClose,
  onSelectLand,
  onNavigateToLand,
  onToggleFileVisibility,
  onLinkFile,
  onDeleteFile,
  onExportFile,
  onEditFeature,
  onDeleteFeature,
}: MapSidebarProps) {
  const [query, setQuery] = useState('')
  const [expandedLand, setExpandedLand] = useState<string | null>(null)

  const stageById = useMemo(() => {
    const m: Record<string, Stage> = {}
    for (const s of stages) m[s.id] = s
    return m
  }, [stages])

  const landById = useMemo(() => {
    const m = new Map<string, Land>()
    for (const l of lands) m.set(l.id, l)
    return m
  }, [lands])

  // Fluxo único: terrenos do cadastro primeiro, depois anexos da ficha, depois desenhos/arquivos
  const items = useMemo<PanelItem[]>(() => {
    const fileById = new Map(files.map((f) => [f.id, f]))
    const out: PanelItem[] = []

    for (const land of lands) {
      const stage = stageById[land.stage_id]
      const linkedFiles = files.filter((f) => f.land_id === land.id)
      const landAtts = attachments.filter((a) => a.landId === land.id)
      const geometry = parseLandGeometry(land)
      let areaSqm: number | null = null
      let perimeterM: number | null = null
      if (geometry) {
        try {
          const m = measureFeature({ type: 'Feature', properties: {}, geometry })
          areaSqm = m.area_sqm || null
          perimeterM = m.perimeter_m || m.line_length_m || null
        } catch {
          /* geometria inválida: usa a área oficial */
        }
      }
      if (areaSqm == null && land.total_area) {
        const n =
          typeof land.total_area === 'string' ? parseFloat(land.total_area) : land.total_area
        if (n > 0) areaSqm = n
      }

      // Origem mostrada no card do terreno: anexo da ficha ou arquivo vinculado
      const primaryOrigin = landAtts[0] ? landAtts[0].fileName : linkedFiles[0]?.name || null

      out.push({
        key: `land:${land.id}`,
        kind: 'land',
        id: land.id,
        name: land.name,
        color: stage?.color || '#94a3b8',
        areaSqm,
        perimeterM,
        origin: primaryOrigin,
        isKmz: linkedFiles.length > 0 || landAtts.length > 0,
        land,
      })
    }

    // Demarcações originadas de anexos de ficha (KML/KMZ/GeoJSON)
    for (const att of attachments) {
      const land = landById.get(att.landId)
      const stage = land?.stage_id ? stageById[land.stage_id] : undefined
      const isExtKmz = /\.(kmz|kml)$/i.test(att.fileName)
      out.push({
        key: `att:${att.documentId}`,
        kind: 'attachment',
        id: att.documentId,
        name: `${land?.name || 'Terreno'} — ${att.fileName}`,
        color: stage?.color || '#3b82f6',
        areaSqm: att.totalAreaSqm || null,
        perimeterM: null,
        origin: att.fileName,
        isKmz: isExtKmz,
        land,
        attachment: att,
      })
    }

    for (const f of features) {
      const fileId = geoFileIdOf(f)
      const fileRec = fileId ? fileById.get(fileId) : undefined
      const linkedLand = f.land_id ? landById.get(f.land_id) : undefined
      const linkedStage = linkedLand?.stage_id ? stageById[linkedLand.stage_id] : undefined
      const drawColor = linkedStage?.color || (fileId ? '#f97316' : '#10b981')
      out.push({
        key: `feat:${f.id}`,
        kind: fileId ? 'import' : 'draw',
        id: f.id,
        name: f.label || f.geom_type,
        color: drawColor,
        areaSqm: f.area_sqm ?? null,
        perimeterM: f.perimeter_m ?? null,
        origin: fileRec ? fileRec.name : 'Desenho no mapa',
        isKmz: !!fileRec,
        land: linkedLand,
        feature: f,
      })
    }
    return out
  }, [lands, stages, features, files, attachments, stageById, landById])

  const totalCount = items.length

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) => {
      const hay = [it.name, it.origin || '']
      if (it.land) hay.push(it.land.code, it.land.city || '', it.land.address || '')
      return hay.join(' ').toLowerCase().includes(q)
    })
  }, [items, query])

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[#0b1220] text-slate-100 shadow-2xl shadow-black/50">
      {/* Cabeçalho */}
      <div className="p-4 border-b border-white/10 flex items-start gap-3 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
          <Layers className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-bold text-white leading-tight">Terrenos Demarcados</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">{totalCount} áreas no mapa</p>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white transition-colors p-1 -m-1"
          title="Fechar painel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Busca */}
      <div className="p-3 border-b border-white/10 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por nome, KMZ ou local..."
            className="h-10 text-sm pl-9 bg-white/5 border-white/10 text-white placeholder:text-slate-500 rounded-lg focus-visible:ring-emerald-500/40"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Lista de cards */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filtered.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-500">
            {totalCount === 0
              ? 'Nenhuma área demarcada ainda. Desenhe no mapa ou importe um KMZ.'
              : 'Nenhum item encontrado para este filtro.'}
          </div>
        )}
        {filtered.map((item) => (
          <PanelCard
            key={item.key}
            item={item}
            expanded={expandedLand === item.key}
            onToggleExpand={
              item.kind === 'land'
                ? () => setExpandedLand(expandedLand === item.key ? null : item.key)
                : undefined
            }
            onVisualize={() => {
              if (item.kind === 'land' && item.land) onSelectLand(item.land)
              else if (item.kind === 'attachment' && item.land) onSelectLand(item.land)
              else if (item.feature && onEditFeature) onEditFeature(item.feature)
            }}
            onNavigateToLand={
              item.land && onNavigateToLand ? () => onNavigateToLand(item.land!) : undefined
            }
            onDelete={
              item.feature && onDeleteFeature ? () => onDeleteFeature(item.feature!) : undefined
            }
          >
            {item.kind === 'land' && item.land && (
              <LandExpandedDetails
                land={item.land}
                stage={stageById[item.land.stage_id]}
                lands={lands}
                features={features.filter((f) => f.land_id === item.land!.id)}
                files={files.filter((f) => f.land_id === item.land!.id)}
                canEdit={canEdit}
                onSelectLand={onSelectLand}
                onToggleFileVisibility={onToggleFileVisibility}
                onLinkFile={onLinkFile}
                onDeleteFile={onDeleteFile}
                onExportFile={onExportFile}
                onEditFeature={onEditFeature}
                onDeleteFeature={onDeleteFeature}
              />
            )}
          </PanelCard>
        ))}
      </div>
    </div>
  )
}

// ---- Card escuro de terreno/desenho ----
function PanelCard({
  item,
  expanded,
  onToggleExpand,
  onVisualize,
  onNavigateToLand,
  onDelete,
  children,
}: {
  item: PanelItem
  expanded: boolean
  onToggleExpand?: () => void
  onVisualize: () => void
  onNavigateToLand?: () => void
  onDelete?: () => void
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-xl bg-[#131c2e] border border-white/10 p-3 space-y-2 hover:border-white/20 transition-colors">
      <div className="flex items-start gap-2.5">
        <span
          className="mt-1 w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
          style={{ backgroundColor: item.color }}
        />
        <button
          onClick={onToggleExpand || onVisualize}
          className={cn('flex-1 min-w-0 text-left', !onToggleExpand && 'cursor-pointer')}
        >
          <span className="text-sm font-semibold text-white truncate block">{item.name}</span>
        </button>
        {item.isKmz && (
          <span className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-slate-200 text-[10px] font-semibold tracking-wide shrink-0">
            KMZ
          </span>
        )}
        {onToggleExpand && (
          <ChevronDown
            className={cn(
              'w-4 h-4 text-slate-500 mt-0.5 shrink-0 transition-transform',
              expanded && 'rotate-180',
            )}
          />
        )}
      </div>

      {(item.areaSqm || item.perimeterM) && (
        <div className="rounded-lg bg-black/30 px-2.5 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          {item.areaSqm ? (
            <span className="flex items-center gap-1.5 text-slate-200">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {fmtHaM2(item.areaSqm)}
            </span>
          ) : null}
          {item.perimeterM ? (
            <span className="flex items-center gap-1.5 text-slate-200">
              <Ruler className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {formatMeters(item.perimeterM)}
            </span>
          ) : null}
        </div>
      )}

      {item.origin && (
        <div className="text-[11px] text-slate-400 truncate">
          <span className="text-slate-500">Origem:</span>{' '}
          <span className="text-slate-200 font-medium">{item.origin}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={onVisualize}
            className="flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
            title="Abrir ficha do terreno"
          >
            <Eye className="w-3.5 h-3.5" />
            Ficha
          </button>
          {onNavigateToLand && (
            <button
              onClick={onNavigateToLand}
              className="flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
              title="Ir para o card no painel de terrenos"
            >
              <span>Card no painel</span>
              <span className="text-[11px]">→</span>
            </button>
          )}
        </div>
        {onDelete && (
          <button
            onClick={onDelete}
            className="flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>
        )}
      </div>

      {expanded && children}
    </div>
  )
}

// ---- Conteúdo expandido do terreno (ficha rápida, áreas e arquivos) ----
function LandExpandedDetails({
  land,
  stage,
  lands,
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
}: {
  land: Land
  stage?: Stage
  lands: Land[]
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
}) {
  return (
    <div className="pt-3 mt-1 border-t border-white/10 space-y-2">
      <div className="text-[11px] text-slate-400 space-y-1">
        <DetailRow label="Código" value={land.code} mono />
        <DetailRow label="Cidade" value={land.city || '—'} />
        <DetailRow label="Endereço" value={land.address || '—'} />
        <DetailRow label="Área total" value={land.total_area ? formatArea(land.total_area) : '—'} />
        <DetailRow
          label="Área aproveitável"
          value={land.usable_area ? formatArea(land.usable_area) : '—'}
        />
        <DetailRow label="Responsável" value={land.responsible_name || '—'} />
        <DetailRow
          label="Etapa"
          value={stage?.name || '—'}
          valueStyle={{ color: stage?.color || undefined }}
        />
        <DetailRow
          label="Valor total"
          value={land.total_price ? formatCurrency(land.total_price) : '—'}
        />
        <DetailRow label="Situação" value={land.next_action || 'Sem pendências registradas'} />
      </div>

      <LandDocumentsCount landId={land.id} />

      <Button
        size="sm"
        variant="outline"
        className="w-full h-7 text-[11px] border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 hover:text-white"
        onClick={() => onSelectLand(land)}
      >
        Abrir cadastro completo
      </Button>

      {features.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
            Áreas delimitadas
          </div>
          {features.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between text-[11px] bg-white/5 border border-white/10 rounded-lg px-2 py-1.5"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-200">{f.label || f.geom_type}</div>
                <div className="text-[10px] text-slate-500">
                  {f.geom_type}
                  {f.area_sqm ? ` • ${Math.round(f.area_sqm).toLocaleString('pt-BR')} m²` : ''}
                </div>
              </div>
              {canEdit && (
                <div className="flex gap-1 shrink-0">
                  {onEditFeature && (
                    <button
                      onClick={() => onEditFeature(f)}
                      className="text-emerald-400 hover:text-emerald-300 text-[10px]"
                      title="Editar"
                    >
                      editar
                    </button>
                  )}
                  {onDeleteFeature && (
                    <button
                      onClick={() => onDeleteFeature(f)}
                      className="text-red-400 hover:text-red-300 text-[10px]"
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

      {canEdit &&
        files.map((file) => (
          <FileRow
            key={file.id}
            file={file}
            lands={lands.length > 0 ? lands : undefined}
            canEdit={canEdit}
            onToggleFileVisibility={onToggleFileVisibility}
            onLinkFile={onLinkFile}
            onDeleteFile={onDeleteFile}
            onExportFile={onExportFile}
          />
        ))}
    </div>
  )
}

function DetailRow({
  label,
  value,
  mono,
  valueStyle,
}: {
  label: string
  value: string
  mono?: boolean
  valueStyle?: React.CSSProperties
}) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-slate-500 shrink-0">{label}</span>
      <span
        className={cn('text-slate-200 text-right truncate', mono && 'font-mono')}
        style={valueStyle}
      >
        {value}
      </span>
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
    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
      <FileText className="w-3 h-3 text-slate-500" />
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
  lands?: Land[]
  canEdit: boolean
  onToggleFileVisibility: (file: GeoFileRecord) => void
  onLinkFile: (file: GeoFileRecord, landId: string) => void
  onDeleteFile: (file: GeoFileRecord) => void
  onExportFile: (file: GeoFileRecord) => void
}) {
  const [landTarget, setLandTarget] = useState<string>(file.land_id || '')
  const [landsList, setLandsList] = useState<Land[]>([])

  // Busca a lista de terrenos sob demanda (o painel pode ter vindo sem ela)
  useEffect(() => {
    let cancelled = false
    import('@/services/crmService').then(({ landsService }) => {
      landsService
        .list()
        .then((ls) => !cancelled && setLandsList(ls))
        .catch(() => undefined)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="bg-white/5 border border-white/10 rounded-lg px-2 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-200 truncate">{file.name}</div>
          <div className="text-[10px] text-slate-500">
            {(file.source_format || 'arquivo').toUpperCase()} • {file.feature_count || 0} elemento
            {file.feature_count === 1 ? '' : 's'}
          </div>
        </div>
        <button
          onClick={() => onToggleFileVisibility(file)}
          className={cn(
            'text-[10px] px-1.5 py-0.5 rounded border shrink-0',
            file.is_visible
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-white/5 border-white/10 text-slate-400',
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
          <SelectTrigger className="h-6 text-[10px] flex-1 bg-white/5 border-white/10 text-slate-200">
            <SelectValue placeholder="Vincular a terreno…" />
          </SelectTrigger>
          <SelectContent className="bg-[#0d1526] border-white/10 text-slate-200">
            <SelectItem value="none">Sem vínculo</SelectItem>
            {(lands?.length ? lands : landsList).map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.code} — {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-1.5 text-[10px] text-emerald-400 hover:text-emerald-300 hover:bg-white/10"
          onClick={() => onLinkFile(file, landTarget)}
          disabled={!canEdit}
        >
          salvar vínculo
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onExportFile(file)}
          className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5"
        >
          <FileDown className="w-3 h-3" /> exportar KML
        </button>
        <button
          onClick={() => onDeleteFile(file)}
          className="text-[10px] text-red-400 hover:text-red-300 flex items-center gap-0.5"
        >
          <Trash2 className="w-3 h-3" /> excluir arquivo
        </button>
      </div>
    </div>
  )
}
