import { normalizeHeader } from '@/services/salesTableImportService'

export interface PartnerColumnMapping {
  name: number
  email: number
  phone: number
  company: number
  creci: number
}

export interface PartnerParsedRow {
  rowNumber: number
  name: string
  email: string
  phone: string
  company: string
  creci: string
  isEmailValid: boolean
  isDuplicateInFile: boolean
  isAlreadyInDb: boolean
  isEmpty: boolean
  rawCells: string[]
}

export interface PartnerFilePreview {
  mapping: PartnerColumnMapping
  headerRowIndex: number
  headers: string[]
  rawGrid: string[][]
  dataRows: PartnerParsedRow[]
  totalRows: number
  validCount: number
  pendingCount: number
  discardedDuplicates: number
  discardedEmpty: number
  alreadyInDbCount: number
}

const NAME_KEYWORDS = ['nome', 'name', 'parceiro', 'contato', 'corretor', 'profissional']
const EMAIL_KEYWORDS = ['email', 'e-mail', 'mail', 'correio']
const PHONE_KEYWORDS = ['telefone', 'celular', 'fone', 'tel', 'whatsapp', 'contato_tel', 'phone']
const COMPANY_KEYWORDS = [
  'empresa',
  'imobiliaria',
  'imobiliária',
  'razao',
  'razão',
  'fantasia',
  'company',
  'incorporadora',
]
const CRECI_KEYWORDS = ['creci', 'registro', 'inscricao', 'inscrição']

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmailValid(email: string): boolean {
  return EMAIL_REGEX.test(email.trim().toLowerCase())
}

/** Detecta automaticamente a linha de cabeçalho varrendo as primeiras 15 linhas */
export function detectPartnerHeaderRow(grid: string[][]): number {
  let bestIdx = 0
  let bestScore = -1
  const limit = Math.min(grid.length, 15)

  for (let r = 0; r < limit; r++) {
    const row = grid[r] || []
    let score = 0
    let filled = 0

    for (const cell of row) {
      const val = normalizeHeader(cell)
      if (!val) continue
      filled++
      if (val.length > 40) continue

      const hasEmail = EMAIL_KEYWORDS.some((k) => val === k || val.includes(k))
      const hasName = NAME_KEYWORDS.some((k) => val === k || val.includes(k))
      const hasPhone = PHONE_KEYWORDS.some((k) => val === k || val.includes(k))
      const hasCompany = COMPANY_KEYWORDS.some((k) => val === k || val.includes(k))
      const hasCreci = CRECI_KEYWORDS.some((k) => val === k || val.includes(k))

      if (hasEmail) score += 4
      if (hasName) score += 3
      if (hasPhone) score += 2
      if (hasCompany) score += 2
      if (hasCreci) score += 2
    }

    if (filled >= 2) score += 1

    if (score > bestScore) {
      bestScore = score
      bestIdx = r
    }
  }

  return bestScore >= 2 ? bestIdx : 0
}

/** Sugere mapeamento de colunas com base nas palavras-chave do cabeçalho */
export function guessPartnerColumnMapping(headers: string[]): PartnerColumnMapping {
  const mapping: PartnerColumnMapping = {
    name: -1,
    email: -1,
    phone: -1,
    company: -1,
    creci: -1,
  }

  headers.forEach((header, idx) => {
    const h = normalizeHeader(header)
    if (!h) return

    if (mapping.email === -1 && EMAIL_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.email = idx
      return
    }
    if (mapping.creci === -1 && CRECI_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.creci = idx
      return
    }
    if (mapping.phone === -1 && PHONE_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.phone = idx
      return
    }
    if (mapping.company === -1 && COMPANY_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.company = idx
      return
    }
    if (mapping.name === -1 && NAME_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.name = idx
      return
    }
  })

  // Fallbacks razoáveis caso não tenha encontrado pelo nome do header
  if (mapping.name === -1 && headers.length > 0) mapping.name = 0
  if (mapping.email === -1 && headers.length > 1) mapping.email = 1

  return mapping
}

/** Constrói a prévia do arquivo parseado a partir do grid, headerRowIndex e mapeamento */
export function buildPartnerPreview(
  rawGrid: string[][],
  headerRowIndex: number,
  mapping: PartnerColumnMapping,
  existingDbEmails: Set<string> = new Set(),
): PartnerFilePreview {
  const safeHeaderIdx = Math.max(0, Math.min(headerRowIndex, Math.max(rawGrid.length - 1, 0)))
  const headerLine = rawGrid[safeHeaderIdx] || []
  const width = rawGrid.reduce((m, r) => Math.max(m, r.length), 0)
  const headers = Array.from({ length: width }, (_, i) => (headerLine[i] || '').trim())

  const rawDataRows = rawGrid.slice(safeHeaderIdx + 1)
  const dataRows: PartnerParsedRow[] = []

  const seenEmailsInFile = new Set<string>()
  let discardedEmpty = 0
  let discardedDuplicates = 0
  let pendingCount = 0
  let validCount = 0
  let alreadyInDbCount = 0

  for (let i = 0; i < rawDataRows.length; i++) {
    const row = rawDataRows[i] || []
    const rawNumber = safeHeaderIdx + 2 + i

    const name = (mapping.name >= 0 ? row[mapping.name] : '')?.trim() || ''
    const email = (mapping.email >= 0 ? row[mapping.email] : '')?.trim().toLowerCase() || ''
    const phone = (mapping.phone >= 0 ? row[mapping.phone] : '')?.trim() || ''
    const company = (mapping.company >= 0 ? row[mapping.company] : '')?.trim() || ''
    const creci = (mapping.creci >= 0 ? row[mapping.creci] : '')?.trim() || ''

    const isCompletelyEmpty = !name && !email && !phone && !company && !creci
    if (isCompletelyEmpty) {
      discardedEmpty++
      continue
    }

    const emailValid = isEmailValid(email)
    let isDuplicateInFile = false
    let isAlreadyInDb = false

    if (email) {
      if (seenEmailsInFile.has(email)) {
        isDuplicateInFile = true
        discardedDuplicates++
      } else {
        seenEmailsInFile.add(email)
      }

      if (existingDbEmails.has(email)) {
        isAlreadyInDb = true
        alreadyInDbCount++
      }
    }

    const isPending = !emailValid || !name.trim()
    if (isPending) {
      pendingCount++
    } else if (!isDuplicateInFile && !isAlreadyInDb) {
      validCount++
    }

    dataRows.push({
      rowNumber: rawNumber,
      name,
      email,
      phone,
      company,
      creci,
      isEmailValid: emailValid,
      isDuplicateInFile,
      isAlreadyInDb,
      isEmpty: false,
      rawCells: row,
    })
  }

  return {
    mapping,
    headerRowIndex: safeHeaderIdx,
    headers,
    rawGrid,
    dataRows,
    totalRows: rawDataRows.length,
    validCount,
    pendingCount,
    discardedDuplicates,
    discardedEmpty,
    alreadyInDbCount,
  }
}
