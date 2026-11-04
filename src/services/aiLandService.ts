import pb from '@/lib/pocketbase/client'
import { streamAgentChat, type StreamAgentChatResult } from '@/lib/skipAi'
import type { Land } from '@/types/crm'

// Cliente do "Cadastrar com IA" — conversa com o agente nativo cadastrador-terrenos
// e grava o terreno nas MESMAS coleções do formulário convencional.

export interface AiDraft {
  name?: string
  city?: string
  state?: string
  address?: string
  address_number?: string
  complement?: string
  neighborhood?: string
  zip_code?: string
  registry_numbers?: string
  internal_id?: string
  responsible_name?: string
  total_area?: string
  usable_area?: string
  lots_count?: string
  terrain_shape?: string
  topography?: string
  documentation_status?: string
  area_features?: string
  price?: string
  price_is_estimated?: boolean
  price_note?: string
  owner_name?: string
  owner_document_id?: string
  owner_share?: string
  contact_source?: string
  source_notes?: string
  general_notes?: string
  _sources?: Record<string, ('user' | 'documento')[]>
}

export interface AiAttachedDoc {
  id: string
  name: string
  size: number
  analyzed: boolean
  content: string
  error: string
  doc_type: string
  category: string
}

export interface AiLandCreated {
  land: Land
  code: string
  stage_name: string
  attached_documents: number
  failed_documents: number
  attachment_errors: string[]
}

const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB por arquivo (limite da análise)
const ACCEPTED_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.gif,.kml,.kmz,.txt,.csv'

export { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES }

function asString(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') {
    // Evita notação científica/precisão exagerada em números vindos do modelo.
    return String(v)
  }
  return String(v)
}

export function normalizeDraft(raw: unknown): AiDraft {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const d: AiDraft = {}
  const strFields: Array<keyof AiDraft> = [
    'name',
    'city',
    'state',
    'address',
    'address_number',
    'complement',
    'neighborhood',
    'zip_code',
    'registry_numbers',
    'internal_id',
    'responsible_name',
    'total_area',
    'usable_area',
    'lots_count',
    'terrain_shape',
    'topography',
    'documentation_status',
    'area_features',
    'price',
    'price_note',
    'owner_name',
    'owner_document_id',
    'owner_share',
    'contact_source',
    'source_notes',
    'general_notes',
  ]
  for (const f of strFields) {
    const v = obj[f as string]
    if (v === null || v === undefined) continue
    const s = asString(v).trim()
    if (s) (d[f] as unknown as string) = s
  }
  if (obj.price_is_estimated === true) d.price_is_estimated = true
  const src = obj._sources
  if (src && typeof src === 'object') {
    const clean: Record<string, ('user' | 'documento')[]> = {}
    for (const k of Object.keys(src as Record<string, unknown>)) {
      const arr = (src as Record<string, unknown>)[k]
      if (Array.isArray(arr)) {
        const vals = arr
          .filter((x) => x === 'user' || x === 'documento')
          .map((x) => x as 'user' | 'documento')
        if (vals.length) clean[k] = vals
      }
    }
    if (Object.keys(clean).length) d._sources = clean
  }
  return d
}

// Extrai o JSON de draft que o agente emite (```json ... ``` ou objeto solto).
export function extractDraftFromText(text: string): AiDraft | null {
  if (!text) return null
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidates: string[] = []
  if (fenced) candidates.push(fenced[1])
  // último objeto JSON na mensagem
  const start = text.lastIndexOf('{')
  if (start !== -1) {
    let depth = 0
    for (let i = start; i < text.length; i++) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') {
        depth--
        if (depth === 0) {
          candidates.push(text.slice(start, i + 1))
          break
        }
      }
    }
  }
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c)
      if (parsed && typeof parsed === 'object') {
        const d = normalizeDraft(parsed)
        if (Object.keys(d).length > 0) return d
      }
    } catch {
      // tenta o próximo candidato
    }
  }
  return null
}

// pb.send lança ClientResponseError em 4xx/5xx — extrai o JSON do corpo.
function extractErrorBody(err: unknown): Record<string, unknown> | null {
  const anyErr = err as { response?: unknown; data?: unknown; status?: number } | null
  if (anyErr && typeof anyErr === 'object') {
    const body = anyErr.response ?? anyErr.data
    if (body && typeof body === 'object') return body as Record<string, unknown>
  }
  return null
}

// Analisa os arquivos anexados na conversa (backend extrai texto quando possível).
export async function analyzeDocuments(files: File[]): Promise<AiAttachedDoc[]> {
  if (files.length === 0) return []
  const fd = new FormData()
  for (const f of files) fd.append('files', f, f.name)
  try {
    const res = await pb.send('/backend/v1/ai-land/analyze-docs', {
      method: 'POST',
      body: fd,
    })
    return (res?.items || []) as AiAttachedDoc[]
  } catch (err) {
    throw new Error(
      (extractErrorBody(err)?.error as string) || 'Falha ao analisar os documentos anexados.',
    )
  }
}

// Envia uma mensagem (com o conteúdo já extraído dos anexos) ao agente e faz o
// stream da resposta. Retorna o draft atualizado (parse do JSON do agente).
export async function sendChatMessage(
  message: string,
  conversationId: string | null,
  docs: AiAttachedDoc[],
  handlers: {
    onChunk?: (delta: string, acc: string) => void
    onProcessingChange?: (processing: boolean) => void
  },
): Promise<{ draft: AiDraft; conversationId: string }> {
  const docTexts = docs.map((d) => ({
    name: d.name,
    content: d.content,
    analyzed: d.analyzed,
    error: d.error,
  }))
  const url =
    '/backend/v1/ai-land/chat' +
    (conversationId ? `?conversation_id=${encodeURIComponent(conversationId)}` : '')
  const res = await pb.send(url, {
    method: 'POST',
    body: JSON.stringify({ message, doc_texts: docTexts }),
    headers: { 'Content-Type': 'application/json' },
  })
  const result: StreamAgentChatResult = await streamAgentChat(res, {
    onChunk: handlers.onChunk,
  })
  const draft = extractDraftFromText(result.content) || {}
  return { draft, conversationId: result.conversation_id || conversationId || '' }
}

// Confirmação: grava o terreno e anexa os arquivos da conversa aos documentos.
export async function confirmLand(params: {
  draft: AiDraft
  conversationId: string
  defaultStageId?: string
  files: File[]
  docMeta: Array<{ name: string; title?: string; category?: string }>
  force?: boolean
}): Promise<{ ok: true; result: AiLandCreated } | { ok: false; duplicate: string }> {
  const fd = new FormData()
  fd.append('draft', JSON.stringify(params.draft))
  fd.append('conversation_id', params.conversationId || '')
  if (params.defaultStageId) fd.append('default_stage_id', params.defaultStageId)
  if (params.force) fd.append('force', 'true')
  fd.append('doc_meta', JSON.stringify(params.docMeta || []))
  for (const f of params.files) fd.append('files', f, f.name)

  let res: Record<string, unknown>
  try {
    res = await pb.send('/backend/v1/ai-land/confirm', {
      method: 'POST',
      body: fd,
    })
  } catch (err) {
    const body = extractErrorBody(err)
    if (body?.duplicate)
      return { ok: false, duplicate: String(body.message || 'Cadastro duplicado.') }
    throw new Error((body?.error as string) || 'Falha ao cadastrar o terreno. Tente novamente.')
  }
  return { ok: true, result: res as unknown as AiLandCreated }
}
