import type { SalesUnitItem } from '@/types/market'
import {
  parseFlexibleNumber,
  guessColumnMapping,
  type RawParsedSheet,
  type ColumnMapping,
} from '@/services/salesTableImportService'

// ==========================================
// Importação centrada na planilha (Inteligência de Mercado)
// A partir de um Excel/CSV, infere nome do empreendimento, tipologias,
// categoria do produto e separa linhas pendentes/descartadas.
// ==========================================

export interface SmartColumnMapping extends ColumnMapping {
  bedrooms: number // índice da coluna de dormitórios (-1 se não mapeado)
  parking: number // índice da coluna de vagas (-1 se não mapeado)
}

export interface ImportUnitRow extends SalesUnitItem {
  pending: boolean // sem valor ou sem área: importada como pendente para correção
  pending_reasons: string[]
  source_row: number // linha original na planilha (1-based, após cabeçalho)
}

export interface ImportPreview {
  units: ImportUnitRow[]
  discardedEmpty: number
  discardedDuplicates: number
  inferredName: string
  inferredCategory: string
  totalRows: number
}

const EMPTY_MAPPING: SmartColumnMapping = {
  category: -1,
  typology: -1,
  private_area: -1,
  table_price: -1,
  promotional_price: -1,
  sold_price: -1,
  unit_identifier: -1,
  status: -1,
  bedrooms: -1,
  parking: -1,
}

export function emptySmartMapping(): SmartColumnMapping {
  return { ...EMPTY_MAPPING }
}

/** Nome do empreendimento inferido do nome do arquivo (sem extensão, separadores viram espaço) */
export function inferDevelopmentName(fileName: string): string {
  const base = fileName.replace(/\.(xlsx|csv|xls)$/i, '').trim()
  return base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Empreendimento Sem Nome'
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/**
 * Mapeamento inteligente: parte do mapeamento padrão e complementa com
 * dormitórios/vagas (para compor a tipologia quando não há coluna descritiva).
 */
export function guessSmartMapping(headers: string[]): SmartColumnMapping {
  const base = guessColumnMapping(headers)
  const smart: SmartColumnMapping = { ...base, bedrooms: -1, parking: -1 }

  headers.forEach((h, idx) => {
    const nh = norm(h)
    if (smart.bedrooms === -1 && (nh.includes('dorm') || nh.includes('quarto'))) {
      smart.bedrooms = idx
    } else if (
      smart.parking === -1 &&
      (nh.includes('vaga') || nh.includes('garagem') || nh.includes('parking'))
    ) {
      smart.parking = idx
    }
  })

  return smart
}

/** Compõe a tipologia a partir das colunas de dormitórios/área/vagas */
function composeTypology(bedrooms: number, area: number, parking: number): string {
  const parts: string[] = []
  if (bedrooms > 0) parts.push(`${bedrooms} dorm${bedrooms > 1 ? 's' : ''}`)
  if (area > 0) parts.push(`${area} m²`)
  if (parking > 0) parts.push(`${parking} vaga${parking > 1 ? 's' : ''}`)
  return parts.join(' / ')
}

/** Normaliza uma categoria de produto em texto livre para as categorias do CRM */
export function normalizeCategory(raw: string, defaultCategory: string): string {
  const n = norm(raw.trim())
  if (!n) return defaultCategory

  if (n.includes('mcmv') || n.includes('minha casa')) {
    if (n.includes('faixa 1') || n.includes('faixa1')) return 'MCMV Faixa 1'
    if (n.includes('faixa 2') || n.includes('faixa2')) return 'MCMV Faixa 2'
    if (n.includes('faixa 3') || n.includes('faixa3')) return 'MCMV Faixa 3'
    return 'MCMV Faixa 1'
  }
  if (n.includes('sbpe')) return 'SBPE Econômico'
  if (n.includes('alto padrao') || n.includes('luxo') || n.includes('high')) {
    return 'Alto Padrão'
  }
  if (n.includes('medio padrao') || n.includes('middle')) return 'Médio Padrão'
  if (n.includes('lote')) {
    return n.includes('fechad') ? 'Loteamento Fechado' : 'Loteamento Aberto'
  }
  if (n.includes('comercial') || n.includes('sala') || n.includes('loja')) return 'Comercial'
  if (n.includes('economico') || n.includes('popular') || n.includes('social')) {
    return 'SBPE Econômico'
  }

  // Texto livre: capitalizar primeira letra
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
}

/** Detecta categoria mais frequente entre as linhas (para sugerir categoria padrão) */
export function inferDominantCategory(
  sheet: RawParsedSheet,
  categoryCol: number,
  defaultCategory: string,
): string {
  if (categoryCol < 0) return defaultCategory
  const counts = new Map<string, number>()
  let nonEmpty = 0
  sheet.rows.forEach((row) => {
    const raw = (row[categoryCol] || '').trim()
    if (!raw) return
    nonEmpty++
    const cat = normalizeCategory(raw, defaultCategory)
    counts.set(cat, (counts.get(cat) || 0) + 1)
  })
  if (nonEmpty === 0) return defaultCategory
  let best = defaultCategory
  let bestCount = 0
  counts.forEach((count, cat) => {
    if (count > bestCount) {
      best = cat
      bestCount = count
    }
  })
  return best
}

/**
 * Constrói a prévia da importação a partir das linhas mapeadas:
 * - linhas totalmente vazias são descartadas (contadas);
 * - linhas duplicadas (mesmo identificador + tipologia + área + valor) são descartadas (contadas);
 * - linhas sem valor ou sem área são importadas como pendentes;
 * - tipologia inferida de colunas descritivas ou de dormitórios/área/vagas.
 */
export function buildImportPreview(
  sheet: RawParsedSheet,
  mapping: SmartColumnMapping,
  options: { fileName: string; defaultCategory: string },
): ImportPreview {
  const { fileName, defaultCategory } = options
  const units: ImportUnitRow[] = []
  let discardedEmpty = 0
  let discardedDuplicates = 0
  const seen = new Set<string>()

  sheet.rows.forEach((row, rowIdx) => {
    const getVal = (idx: number) => (idx >= 0 && row[idx] !== undefined ? row[idx].trim() : '')

    const area = parseFlexibleNumber(getVal(mapping.private_area))
    const tablePrice = parseFlexibleNumber(getVal(mapping.table_price))
    const promoPrice = parseFlexibleNumber(getVal(mapping.promotional_price))
    const soldPrice = parseFlexibleNumber(getVal(mapping.sold_price))
    const bedrooms = parseFlexibleNumber(getVal(mapping.bedrooms))
    const parking = parseFlexibleNumber(getVal(mapping.parking))
    const unitId = getVal(mapping.unit_identifier)

    // Linha totalmente vazia (sem nenhum dado relevante em nenhuma célula)
    const hasAnyData = row.some((cell) => cell && cell.trim().length > 0)
    if (!hasAnyData) {
      discardedEmpty++
      return
    }

    const hasAnyValue = tablePrice > 0 || promoPrice > 0 || soldPrice > 0
    if (!hasAnyValue && area <= 0 && !unitId && bedrooms <= 0) {
      // Linha com algum texto solto, mas sem nada que caracterize uma unidade
      discardedEmpty++
      return
    }

    // Tipologia: coluna descritiva tem prioridade; senão, compõe de dorms/área/vagas
    const rawTypology = getVal(mapping.typology)
    const typology =
      rawTypology ||
      composeTypology(bedrooms, area, parking) ||
      (unitId ? `Unidade ${unitId}` : 'Padrão')

    const rawCat = getVal(mapping.category)
    const category = normalizeCategory(rawCat, defaultCategory)

    // Duplicata: mesmo identificador + tipologia + área + valor de tabela
    const dedupeKey = `${norm(unitId)}|${norm(typology)}|${area}|${tablePrice}`
    if (seen.has(dedupeKey)) {
      discardedDuplicates++
      return
    }
    seen.add(dedupeKey)

    const rawStatus = getVal(mapping.status).toLowerCase()
    let status: SalesUnitItem['status'] = 'disponivel'
    if (rawStatus.includes('vend')) status = 'vendida'
    else if (rawStatus.includes('reserv')) status = 'reservada'

    const pendingReasons: string[] = []
    if (!hasAnyValue) pendingReasons.push('Sem valor')
    if (area <= 0) pendingReasons.push('Sem área')

    units.push({
      id: `unit_${Date.now()}_${rowIdx}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      typology,
      private_area: area,
      table_price: tablePrice,
      promotional_price: promoPrice > 0 ? promoPrice : undefined,
      sold_price: soldPrice > 0 ? soldPrice : undefined,
      unit_identifier: unitId || `Unidade ${rowIdx + 1}`,
      status,
      pending: pendingReasons.length > 0,
      pending_reasons: pendingReasons,
      source_row: rowIdx + 1,
    })
  })

  return {
    units,
    discardedEmpty,
    discardedDuplicates,
    inferredName: inferDevelopmentName(fileName),
    inferredCategory: inferDominantCategory(sheet, mapping.category, defaultCategory),
    totalRows: sheet.rows.length,
  }
}

/** Converte a prévia editada em unidades finais para gravar (remove marcação interna) */
export function previewToUnits(units: ImportUnitRow[]): SalesUnitItem[] {
  return units.map((u) => ({ ...u }))
}
