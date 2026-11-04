// Painéis flutuantes do mapa: medidas do desenho e diálogo de salvamento
import { useState } from 'react'
import { X } from 'lucide-react'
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatM2, formatHectares, formatMeters, type GeoMeasurement } from '@/lib/geoMeasure'
import type { Land } from '@/types/crm'

interface MeasurePanelProps {
  measurement: GeoMeasurement
  canDraw: boolean
  hasSelection: boolean
  onClose: () => void
  onSave: () => void
  onDuplicate: () => void
  onNewLand: () => void
}

// Painel de medidas do último desenho (área, hectares, perímetro, segmentos, vértices)
export function MeasurePanel({
  measurement,
  canDraw,
  hasSelection,
  onClose,
  onSave,
  onDuplicate,
  onNewLand,
}: MeasurePanelProps) {
  return (
    <div className="absolute bottom-6 left-14 z-[500] bg-white/95 rounded-lg shadow-lg border border-slate-200 p-3 max-w-xs text-xs space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-700">Medidas do desenho</span>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {measurement.area_sqm > 0 && (
        <>
          <div className="flex justify-between">
            <span className="text-slate-500">Área</span>
            <span className="font-medium">{formatM2(measurement.area_sqm)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Hectares</span>
            <span className="font-medium">{formatHectares(measurement.area_hectares)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Perímetro</span>
            <span className="font-medium">{formatMeters(measurement.perimeter_m)}</span>
          </div>
        </>
      )}
      {measurement.line_length_m > 0 && (
        <div className="flex justify-between">
          <span className="text-slate-500">Distância</span>
          <span className="font-medium">{formatMeters(measurement.line_length_m)}</span>
        </div>
      )}
      {measurement.segments.length > 0 && (
        <details className="pt-1">
          <summary className="cursor-pointer text-slate-500">
            Segmentos ({measurement.segments.length})
          </summary>
          <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
            {measurement.segments.map((s) => (
              <div key={s.index} className="flex justify-between text-[10px]">
                <span className="text-slate-400">
                  {s.index + 1}: {s.from[1].toFixed(6)}, {s.from[0].toFixed(6)}
                </span>
                <span>{formatMeters(s.distance_m)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
      {measurement.vertices.length > 0 && (
        <details>
          <summary className="cursor-pointer text-slate-500">
            Vértices ({measurement.vertices.length})
          </summary>
          <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
            {measurement.vertices.map((v) => (
              <div key={v.index} className="text-[10px] text-slate-500 font-mono">
                {v.index + 1}: {v.lat.toFixed(6)}, {v.lng.toFixed(6)}
              </div>
            ))}
          </div>
        </details>
      )}
      {canDraw && hasSelection && (
        <div className="flex gap-1.5 pt-1 border-t border-slate-100">
          <button
            onClick={onSave}
            className="flex-1 h-7 rounded bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-700"
          >
            Salvar
          </button>
          <button
            onClick={onDuplicate}
            className="flex-1 h-7 rounded border border-slate-200 text-[11px] hover:bg-slate-50"
          >
            Duplicar
          </button>
          <button
            onClick={onNewLand}
            className="flex-1 h-7 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] hover:bg-emerald-100"
          >
            Novo terreno
          </button>
        </div>
      )}
    </div>
  )
}

interface SaveFeatureDialogProps {
  open: boolean
  lands: Land[]
  saving: boolean
  onClose: () => void
  onSave: (landId: string, label: string) => void
}

// Diálogo para salvar o desenho como área delimitada de um terreno existente
export function SaveFeatureDialog({
  open,
  lands,
  saving,
  onClose,
  onSave,
}: SaveFeatureDialogProps) {
  const [landId, setLandId] = useState('')
  const [label, setLabel] = useState('')

  const submit = () => {
    if (!landId) return
    onSave(landId, label.trim() || 'Área delimitada')
    setLandId('')
    setLabel('')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Salvar área delimitada</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Vincular ao terreno</Label>
            <Select value={landId} onValueChange={setLandId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o terreno…" />
              </SelectTrigger>
              <SelectContent>
                {lands.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.code} — {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Nome da área</Label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex.: Área delimitada 1"
            />
          </div>
          <p className="text-xs text-slate-500">
            A área oficial da matrícula não é alterada — o desenho fica registrado como área
            delimitada do terreno.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!landId || saving} onClick={submit}>
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
