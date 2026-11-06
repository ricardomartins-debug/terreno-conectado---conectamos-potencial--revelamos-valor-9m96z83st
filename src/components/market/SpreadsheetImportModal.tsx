import React, { useState, useMemo, useRef, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Upload,
} from 'lucide-react'
import type { Development, SalesUnitItem } from '@/types/market'
import {
  parseCsvText,
  parseXlsxFile,
  type RawParsedSheet,
} from '@/services/salesTableImportService'
import {
  buildImportPreview,
  emptySmartMapping,
  type ImportPreview,
  type ImportUnitRow,
  type SmartColumnMapping,
} from '@/services/spreadsheetImportService'
import { geocodeAddress, type GeocodeResult } from '@/services/geoService'
import { toast } from '@/hooks/use-toast'
import { formatCurrency } from '@/lib/formatters'

interface SpreadsheetImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  developments: Development[]
  categories: string[]
  onConfirm: (payload: {
    developmentName: string
    city: string
    neighborhood: string
    state: string
    address: string
    lat: number | null
    lng: number | null
    existingDevelopmentId: string | null // quando somar à tabela de um empreendimento existente
    sourceType: 'import_csv' | 'import_excel'
    fileName: string
    units: SalesUnitItem[]
    pendingCount: number
    discardedEmpty: number
    discardedDuplicates: number
  }) => Promise<void>
}

const MAPPING_FIELDS: Array<{
  key: keyof SmartColumnMapping
  label: string
  optionalLabel: string
}> = [
  { key: 'unit_identifier', label: 'Identificador da Unidade', optionalLabel: 'Gerar automático' },
  { key: 'category', label: 'Categoria do Produto', optionalLabel: 'Usar categoria padrão' },
  {
    key: 'typology',
    label: 'Tipologia (coluna descritiva)',
    optionalLabel: 'Inferir de dorms/área/vagas',
  },
  { key: 'private_area', label: 'Área Privativa (m²)', optionalLabel: 'Não mapear' },
  { key: 'bedrooms', label: 'Dormitórios', optionalLabel: 'Não mapear' },
  { key: 'parking', label: 'Vagas', optionalLabel: 'Não mapear' },
  { key: 'table_price', label: 'Preço de Tabela (R$)', optionalLabel: 'Não mapear' },
  { key: 'promotional_price', label: 'Preço Promocional (R$)', optionalLabel: 'Não mapear' },
  { key: 'sold_price', label: 'Preço Vendido (R$)', optionalLabel: 'Não mapear' },
  { key: 'status', label: 'Status da Unidade', optionalLabel: 'Padrão: Disponível' },
]

const normName = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Deriva cidade/bairro a partir do display_name do Nominatim (heurística editável) */
function deriveCityNeighborhood(displayName: string): {
  city: string
  neighborhood: string
  state: string
} {
  const parts = displayName
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return { city: '', neighborhood: '', state: 'SP' }
  // Remove país (último)
  parts.pop()
  // Remove UF (ex.: "São Paulo", "SP") se sobrar mais de um nível
  if (parts.length > 1) {
    const last = parts[parts.length - 1]
    if (last.length <= 2 || /^(estado|state)/i.test(last)) {
      const uf = last.length <= 2 ? last.toUpperCase() : ''
      parts.pop()
      return {
        city: parts[parts.length - 1] || '',
        neighborhood: parts[parts.length - 2] || '',
        state: uf || 'SP',
      }
    }
  }
  return {
    city: parts[parts.length - 1] || '',
    neighborhood: parts[parts.length - 2] || '',
    state: 'SP',
  }
}

export function SpreadsheetImportModal({
  open,
  onOpenChange,
  developments,
  categories,
  onConfirm,
}: SpreadsheetImportModalProps) {
  const [step, setStep] = useState<'upload' | 'preview'>('upload')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fileName, setFileName] = useState('')
  const [sourceType, setSourceType] = useState<'import_csv' | 'import_excel'>('import_csv')
  const [parsedSheet, setParsedSheet] = useState<RawParsedSheet | null>(null)
  const [mapping, setMapping] = useState<SmartColumnMapping>(emptySmartMapping())
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [devName, setDevName] = useState('')
  const [defaultCategory, setDefaultCategory] = useState(categories[0] || 'Residencial')

  // Endereço / geocodificação
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [stateUf, setStateUf] = useState('SP')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [geocoding, setGeocoding] = useState(false)
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([])

  // Duplicidade
  const [duplicateChoice, setDuplicateChoice] = useState<'append' | 'create' | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Empreendimento existente com mesmo nome (normalizado) na mesma cidade
  const existingDev = useMemo(() => {
    if (!devName.trim() || !city.trim()) return null
    const nName = normName(devName)
    const nCity = normName(city)
    return (
      developments.find((d) => normName(d.name) === nName && normName(d.city || '') === nCity) ||
      null
    )
  }, [devName, city, developments])

  useEffect(() => {
    if (existingDev && !duplicateChoice) setDuplicateChoice('append')
    if (!existingDev) setDuplicateChoice(null)
  }, [existingDev, duplicateChoice])

  const handleReset = () => {
    setStep('upload')
    setFileName('')
    setParsedSheet(null)
    setPreview(null)
    setMapping(emptySmartMapping())
    setDevName('')
    setAddress('')
    setCity('')
    setNeighborhood('')
    setStateUf('SP')
    setCoords(null)
    setGeoResults([])
    setDuplicateChoice(null)
    setSourceType('import_csv')
  }

  const rebuildPreview = (
    sheet: RawParsedSheet,
    m: SmartColumnMapping,
    fName: string,
    cat: string,
  ) => {
    const p = buildImportPreview(sheet, m, { fileName: fName, defaultCategory: cat })
    setPreview(p)
  }

  const handleFileUpload = async (file: File) => {
    setLoading(true)
    setFileName(file.name)
    const isXlsx = /\.(xlsx)$/i.test(file.name)
    setSourceType(isXlsx ? 'import_excel' : 'import_csv')

    try {
      let sheet: RawParsedSheet
      if (isXlsx) {
        sheet = await parseXlsxFile(file)
      } else {
        const text = await file.text()
        sheet = parseCsvText(text)
      }
      if (!sheet.headers.length || !sheet.rows.length) {
        throw new Error('O arquivo não contém cabeçalhos ou linhas de dados suficientes.')
      }
      const guessed = emptySmartMapping()
      // Reaproveita o mapeamento inteligente (importado do serviço de inferência)
      const { guessSmartMapping } = await import('@/services/spreadsheetImportService')
      Object.assign(guessed, guessSmartMapping(sheet.headers))

      setParsedSheet(sheet)
      setMapping(guessed)
      setDevName(
        preview?.inferredName ||
          file.name
            .replace(/\.(xlsx|csv|xls)$/i, '')
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim(),
      )
      rebuildPreview(sheet, guessed, file.name, defaultCategory)
      setStep('preview')
    } catch (err: unknown) {
      toast({
        title: 'Falha ao processar arquivo',
        description:
          err instanceof Error
            ? err.message
            : 'Verifique se o arquivo está em formato CSV ou XLSX válido.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleGeocode = async () => {
    const q = address.trim()
    if (!q) {
      toast({
        title: 'Endereço insuficiente',
        description: 'Digite o endereço do empreendimento para sugerir cidade e bairro.',
        variant: 'destructive',
      })
      return
    }
    setGeocoding(true)
    setGeoResults([])
    try {
      const found = await geocodeAddress(q)
      if (found.length === 0) {
        toast({
          title: 'Não localizado',
          description: 'Confirme cidade e bairro manualmente nos campos abaixo.',
          variant: 'destructive',
        })
        return
      }
      // Aplica a primeira sugestão automaticamente; demais ficam listadas
      applyGeoResult(found[0])
      setGeoResults(found)
    } catch {
      toast({
        title: 'Erro na busca de endereço',
        description:
          'Não foi possível consultar o serviço de geocodificação. Confirme manualmente.',
        variant: 'destructive',
      })
    } finally {
      setGeocoding(false)
    }
  }

  const applyGeoResult = (r: GeocodeResult) => {
    const derived = deriveCityNeighborhood(r.display_name)
    setCity(derived.city)
    setNeighborhood(derived.neighborhood)
    if (derived.state) setStateUf(derived.state)
    setCoords({ lat: Math.round(r.lat * 1e6) / 1e6, lng: Math.round(r.lon * 1e6) / 1e6 })
  }

  const canConfirm = Boolean(
    devName.trim() && city.trim() && preview && preview.units.length > 0 && duplicateChoice,
  )

  const handleConfirm = async () => {
    if (!preview || !canConfirm || saving) return
    setSaving(true)
    try {
      const units: SalesUnitItem[] = preview.units.map((u) => ({
        id: u.id,
        category: u.category,
        typology: u.typology,
        private_area: u.private_area,
        table_price: u.table_price,
        promotional_price: u.promotional_price,
        sold_price: u.sold_price,
        unit_identifier: u.unit_identifier,
        status: u.status,
        notes: u.pending ? `Pendente: ${u.pending_reasons.join('; ')}` : u.notes,
      }))
      await onConfirm({
        developmentName: devName.trim(),
        city: city.trim(),
        neighborhood: neighborhood.trim(),
        state: stateUf.trim() || 'SP',
        address: address.trim(),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        existingDevelopmentId: existingDev && duplicateChoice === 'append' ? existingDev.id : null,
        sourceType,
        fileName,
        units,
        pendingCount: preview.units.filter((u) => u.pending).length,
        discardedEmpty: preview.discardedEmpty,
        discardedDuplicates: preview.discardedDuplicates,
      })
      handleReset()
    } finally {
      setSaving(false)
    }
  }

  const updateUnit = (unitId: string, patch: Partial<ImportUnitRow>) => {
    setPreview((prev) =>
      prev
        ? {
            ...prev,
            units: prev.units.map((u) => {
              if (u.id !== unitId) return u
              const next = { ...u, ...patch }
              const noValue =
                (next.table_price || 0) <= 0 &&
                (next.promotional_price || 0) <= 0 &&
                (next.sold_price || 0) <= 0
              const noArea = (next.private_area || 0) <= 0
              const reasons: string[] = []
              if (noValue) reasons.push('Sem valor')
              if (noArea) reasons.push('Sem área')
              return { ...next, pending: reasons.length > 0, pending_reasons: reasons }
            }),
          }
        : prev,
    )
  }

  const mappingSummaryWarnings = useMemo(() => {
    if (!preview) return []
    const warns: string[] = []
    if (mapping.private_area < 0)
      warns.push('Área privativa não mapeada: nenhuma média por m² será calculada.')
    if (mapping.table_price < 0 && mapping.promotional_price < 0 && mapping.sold_price < 0)
      warns.push('Nenhuma coluna de valor mapeada: todas as linhas ficarão pendentes.')
    return warns
  }, [mapping, preview])

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) handleReset()
        onOpenChange(val)
      }}
    >
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
            Importar Planilha de Vendas
          </DialogTitle>
          <DialogDescription className="text-xs">
            Suba um Excel/CSV, digite apenas o endereço e o sistema cadastra o empreendimento e
            calcula o valor médio da região por tipologia automaticamente.
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="py-4 space-y-5">
            {/* Endereço primeiro: fluxo centrado na planilha */}
            <div className="p-3 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 space-y-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                  Endereço do empreendimento
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleGeocode()}
                    placeholder="Ex.: Av. Brasil, 1200, Campinas"
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGeocode}
                    disabled={geocoding}
                    className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 text-xs"
                  >
                    {geocoding ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5" />
                    )}
                    Localizar
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Cidade *</Label>
                  <Input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex.: Campinas"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Bairro</Label>
                  <Input
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ex.: Cambuí"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Estado</Label>
                  <Input
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value)}
                    placeholder="SP"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              {geoResults.length > 1 && (
                <div className="rounded border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-32 overflow-y-auto">
                  {geoResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => applyGeoResult(r)}
                      className="w-full text-left px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                    >
                      {r.display_name}
                    </button>
                  ))}
                </div>
              )}
              {coords && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Coordenadas capturadas ({coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}).
                  Confirme cidade/bairro sugeridos antes de seguir.
                </p>
              )}
            </div>

            {/* Upload */}
            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center">
              <Upload className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Planilha de vendas (Excel ou CSV)
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-3">
                A primeira linha deve conter os cabeçalhos (ex.: Unidade, Tipologia, Área, Vlr
                Tabela). O mapeamento de colunas é sugerido automaticamente e fica editável.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileUpload(f)
                  e.target.value = ''
                }}
                disabled={loading}
              />
              <Button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 text-xs"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4" />
                )}
                {loading ? 'Analisando arquivo...' : 'Escolher arquivo'}
              </Button>
            </div>
          </div>
        )}

        {step === 'preview' && parsedSheet && preview && (
          <div className="py-2 space-y-4">
            {/* Nome do empreendimento + duplicidade */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Nome do empreendimento (editável)</Label>
                <Input
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  className="h-8 text-xs"
                />
                <p className="text-[11px] text-slate-500">
                  {city.trim()
                    ? `Cidade: ${city}${neighborhood ? ` • ${neighborhood}` : ''}`
                    : 'Cidade não informada — volte e informe o endereço.'}
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Categoria padrão (quando a linha não tiver)
                </Label>
                <Select
                  value={defaultCategory}
                  onValueChange={(val) => {
                    setDefaultCategory(val)
                    rebuildPreview(parsedSheet, mapping, fileName, val)
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {existingDev && (
              <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 space-y-2">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Já existe “{existingDev.name}” em {existingDev.city}. O que fazer?
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="radio"
                      checked={duplicateChoice === 'append'}
                      onChange={() => setDuplicateChoice('append')}
                      className="text-indigo-600"
                    />
                    Somar como nova versão da tabela existente
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="radio"
                      checked={duplicateChoice === 'create'}
                      onChange={() => setDuplicateChoice('create')}
                      className="text-indigo-600"
                    />
                    Criar novo empreendimento com esta tabela
                  </label>
                </div>
              </div>
            )}

            {/* Mapeamento de colunas (sugestão automática, editável) */}
            <details className="group rounded-lg border border-slate-200 dark:border-slate-800">
              <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                Mapeamento de colunas (sugestão automática — clique para ajustar)
              </summary>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 px-3 pb-3">
                {MAPPING_FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label className="text-[11px]">{f.label}</Label>
                    <Select
                      value={mapping[f.key] >= 0 ? String(mapping[f.key]) : 'none'}
                      onValueChange={(val) => {
                        const next = {
                          ...mapping,
                          [f.key]: val === 'none' ? -1 : parseInt(val, 10),
                        }
                        setMapping(next)
                        rebuildPreview(parsedSheet, next, fileName, defaultCategory)
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none" className="text-xs">
                          -- {f.optionalLabel} --
                        </SelectItem>
                        {parsedSheet.headers.map((h, i) => (
                          <SelectItem key={i} value={String(i)} className="text-xs">
                            Coluna {i + 1}: {h || `(sem nome ${i + 1})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            </details>

            {mappingSummaryWarnings.map((w, i) => (
              <p
                key={i}
                className="text-[11px] text-amber-700 dark:text-amber-400 flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {w}
              </p>
            ))}

            {/* Resumo de descartadas */}
            {(preview.discardedEmpty > 0 || preview.discardedDuplicates > 0) && (
              <p className="text-[11px] text-slate-500">
                {preview.discardedEmpty} linha(s) vazia(s) e {preview.discardedDuplicates}{' '}
                duplicada(s) foram descartadas automaticamente.
              </p>
            )}

            {/* Prévia editável das linhas inferidas */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto max-h-80">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold sticky top-0">
                  <tr>
                    <th className="p-2 border-b">Unidade</th>
                    <th className="p-2 border-b">Tipologia</th>
                    <th className="p-2 border-b text-right">Área (m²)</th>
                    <th className="p-2 border-b text-right">Preço Tabela</th>
                    <th className="p-2 border-b">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {preview.units.map((u) => (
                    <tr
                      key={u.id}
                      className={
                        u.pending
                          ? 'bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="p-2 font-medium whitespace-nowrap">{u.unit_identifier}</td>
                      <td className="p-2">
                        <Input
                          value={u.typology}
                          onChange={(e) => updateUnit(u.id, { typology: e.target.value })}
                          className="h-7 text-xs w-36"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <Input
                          type="number"
                          value={u.private_area || ''}
                          onChange={(e) =>
                            updateUnit(u.id, { private_area: parseFloat(e.target.value) || 0 })
                          }
                          className="h-7 text-xs w-20 text-right"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <Input
                          type="number"
                          value={u.table_price || ''}
                          onChange={(e) =>
                            updateUnit(u.id, { table_price: parseFloat(e.target.value) || 0 })
                          }
                          className="h-7 text-xs w-28 text-right"
                        />
                        {u.table_price > 0 && u.private_area > 0 && (
                          <span className="block text-[10px] text-slate-400">
                            {formatCurrency(u.table_price / u.private_area)}/m²
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        {u.pending ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 text-[10px] font-semibold">
                            Pendente: {u.pending_reasons.join(' + ')}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 text-[10px] font-semibold">
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {preview.units.length} unidade(s) inferidas de {preview.totalRows} linha(s) do
                arquivo
                {preview.units.some((u) => u.pending) &&
                  ` • ${preview.units.filter((u) => u.pending).length} pendente(s) para corrigir`}
              </span>
              <span>Linhas pendentes são importadas e destacadas para correção depois.</span>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep('upload')}
                disabled={saving}
              >
                Voltar
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={!canConfirm || saving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Confirmar e analisar região
                <ArrowRight className="w-4 h-4" />
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
