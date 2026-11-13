// Módulo de arraste do alfinete de empreendimento no MapView.
// Extrai a persistência da posição e o HTML da nota de feedback
// (coordenadas + Salvar/Cancelar) para não inflar o MapView.tsx.
import type { Development } from '@/types/market'
import { developmentsService } from '@/services/developmentService'
import { escapeHtml } from './geoHelpers'

// Persiste a nova posição no registro do empreendimento (vale para todos os
// usuários e sobrevive ao recarregamento). Empreendimentos sem posição válida
// (nulos ou 0,0) nem chegam a ter alfinete — fallback atual preservado.
export async function saveDevelopmentPosition(
  devId: string,
  lat: number,
  lng: number,
): Promise<Development> {
  return await developmentsService.update(devId, { lat, lng })
}

// Nota de estado do arraste em curso (feedback flutuante).
export interface DragStateNote {
  devId: string
  devName: string
  lat: number
  lng: number
  saving: boolean
  error: string | null
}

export function buildDragNoteHtml(note: DragStateNote): string {
  const pos = `${note.lat.toFixed(6)}, ${note.lng.toFixed(6)}`
  const buttonsHtml = note.saving
    ? `<span style="font-size:10px; color:#8c8c8c; font-style:italic;">salvando…</span>`
    : note.error
      ? `<span style="font-size:10px; color:#b42318; font-weight:600;">${escapeHtml(note.error)}</span>`
      : `<button type="button" data-drag-action="save" style="background:#B4552D; color:#ffffff; border:none; border-radius:6px; padding:4px 10px; font-size:10px; font-weight:700; cursor:pointer; font-family:sans-serif;">Salvar posição</button>
         <button type="button" data-drag-action="cancel" style="background:#ffffff; color:#1C1C1C; border:1px solid rgba(28,28,28,0.2); border-radius:6px; padding:4px 10px; font-size:10px; font-weight:600; cursor:pointer; font-family:sans-serif;">Cancelar</button>`
  return `
    <div style="display:flex; align-items:center; gap:10px; padding:6px 10px; background:#F2EFE8; color:#1C1C1C; border:1px solid rgba(28,28,28,0.15); border-radius:10px; box-shadow:0 6px 18px rgba(28,28,28,0.2); font-family:sans-serif; white-space:nowrap;">
      <span style="font-size:10px; font-weight:600; color:#595959; max-width:160px; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(note.devName)}</span>
      <span style="font-family:monospace; font-size:11px; font-weight:700; color:#B4552D;">${escapeHtml(pos)}</span>
      <span style="display:flex; gap:5px;">${buttonsHtml}</span>
    </div>
  `
}
