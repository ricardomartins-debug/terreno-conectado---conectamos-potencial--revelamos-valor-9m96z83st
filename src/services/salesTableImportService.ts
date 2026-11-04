import JSZip from 'jszip'
import type { SalesUnitItem } from '@/types/market'

export interface RawParsedSheet {
  headers: string[]
  rows: string[][]
}

export interface ColumnMapping {
  category: number // índice da coluna de categoria (-1 se não mapeado)
  typology: number // índice da tipologia
  private_area: number // índice da área privativa m²
  table_price: number // índice do preço de tabela
  promotional_price: number // índice do preço promocional
  sold_price: number // índice do preço vendido
  unit_identifier: number // índice do identificador (ex: Apto 101)
  status: number // índice do status
}

/**
 * Converte valor textual brasileiro/americano em número de forma resiliente
 * Ex: "R$ 450.000,00" -> 450000; "58,5" -> 58.5; "65.5 m²" -> 65.5
 */
export function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (!val) return 0
  let str = String(val).trim()
  // Remover moeda, m², espaços
  str = str.replace(/[R$\s\u00A0m²]/gi, '')
  if (!str) return 0

  // Se tem vírgula e ponto (ex: 450.000,00)
  if (str.includes(',') && str.includes('.')) {
    // Se o ponto vem antes da vírgula (formato BR 1.234,56)
    if (str.indexOf('.') < str.indexOf(',')) {
      str = str.replace(/\./g, '').replace(',', '.')
    } else {
      // Formato US 1,234.56
      str = str.replace(/,/g, '')
    }
  } else if (str.includes(',')) {
    // Apenas vírgula (58,5 ou 450000,00)
    str = str.replace(',', '.')
  }

  const num = parseFloat(str)
  return isNaN(num) ? 0 : num
}

/**
 * Parse simples e robusto de CSV suportando aspas e múltiplos delimitadores (; , \t)
 */
export function parseCsvText(text: string): RawParsedSheet {
  // Limpar BOM se houver
  const clean = text.replace(/^\uFEFF/, '')
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return { headers: [], rows: [] }

  // Detectar delimitador baseado na primeira linha
  const firstLine = lines[0]
  const countSemi = (firstLine.match(/;/g) || []).length
  const countComma = (firstLine.match(/,/g) || []).length
  const countTab = (firstLine.match(/\t/g) || []).length

  let delim = ';'
  if (countTab > countSemi && countTab > countComma) delim = '\t'
  else if (countComma > countSemi) delim = ','

  const parseLine = (line: string): string[] => {
    const res: string[] = []
    let curr = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          curr += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === delim && !inQuotes) {
        res.push(curr.trim())
        curr = ''
      } else {
        curr += char
      }
    }
    res.push(curr.trim())
    return res
  }

  const headers = parseLine(lines[0])
  const rows = lines.slice(1).map(parseLine)

  return { headers, rows }
}

/**
 * Leitor nativo de XLSX via JSZip e XML de planilhas Office Open XML
 * Sem dependências externas pesadas (usa apenas jszip já presente no package.json).
 */
export async function parseXlsxFile(file: File): Promise<RawParsedSheet> {
  const arrayBuffer = await file.arrayBuffer()
  const zip = await JSZip.loadAsync(arrayBuffer)

  // 1. Ler sharedStrings.xml (se existir)
  const sharedStringsXml = await zip.file('xl/sharedStrings.xml')?.async('string')
  const sharedStrings: string[] = []
  if (sharedStringsXml) {
    const parser = new DOMParser()
    const doc = parser.parseFromString(sharedStringsXml, 'application/xml')
    const siElements = doc.getElementsByTagName('si')
    for (let i = 0; i < siElements.length; i++) {
      const si = siElements[i]
      const tElements = si.getElementsByTagName('t')
      let text = ''
      for (let j = 0; j < tElements.length; j++) {
        text += tElements[j].textContent || ''
      }
      sharedStrings.push(text)
    }
  }

  // 2. Ler primeira planilha: sheet1.xml
  const sheetXml =
    (await zip.file('xl/worksheets/sheet1.xml')?.async('string')) ||
    (await zip.file(/xl\/worksheets\/sheet.*\.xml/i)[0]?.async('string'))

  if (!sheetXml) {
    throw new Error('Nenhuma planilha encontrada dentro do arquivo Excel (.xlsx)')
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(sheetXml, 'application/xml')
  const rowElements = doc.getElementsByTagName('row')

  const parsedRows: string[][] = []

  const colLetterToIndex = (col: string): number => {
    let index = 0
    for (let i = 0; i < col.length; i++) {
      index = index * 26 + (col.charCodeAt(i) - 64)
    }
    return index - 1
  }

  for (let r = 0; r < rowElements.length; r++) {
    const rowEl = rowElements[r]
    const cElements = rowEl.getElementsByTagName('c')
    const rowValues: string[] = []

    for (let c = 0; c < cElements.length; c++) {
      const cell = cElements[c]
      const rAttr = cell.getAttribute('r') || ''
      const colLetters = rAttr.replace(/[0-9]/g, '')
      const colIdx = colLetters ? colLetterToIndex(colLetters) : c

      const type = cell.getAttribute('t')
      const vEl = cell.getElementsByTagName('v')[0]
      let value = vEl ? vEl.textContent || '' : ''

      if (type === 's') {
        const strIdx = parseInt(value, 10)
        value = sharedStrings[strIdx] !== undefined ? sharedStrings[strIdx] : value
      } else if (type === 'inlineStr') {
        const isEl = cell.getElementsByTagName('is')[0]
        value = isEl ? isEl.textContent || '' : ''
      }

      while (rowValues.length < colIdx) {
        rowValues.push('')
      }
      rowValues[colIdx] = value.trim()
    }

    if (rowValues.some((v) => v.length > 0)) {
      parsedRows.push(rowValues)
    }
  }

  if (parsedRows.length === 0) {
    return { headers: [], rows: [] }
  }

  return {
    headers: parsedRows[0],
    rows: parsedRows.slice(1),
  }
}

/**
 * Sugere mapeamento inteligente com base nos nomes das colunas em português
 */
export function guessColumnMapping(headers: string[]): ColumnMapping {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')

  const mapping: ColumnMapping = {
    category: -1,
    typology: -1,
    private_area: -1,
    table_price: -1,
    promotional_price: -1,
    sold_price: -1,
    unit_identifier: -1,
    status: -1,
  }

  headers.forEach((h, idx) => {
    const nh = norm(h)

    if (
      mapping.category === -1 &&
      (nh.includes('categoria') ||
        nh.includes('faixa') ||
        nh.includes('padrao') ||
        nh.includes('produto'))
    ) {
      mapping.category = idx
    } else if (
      mapping.typology === -1 &&
      (nh.includes('tipologia') ||
        nh.includes('tipo') ||
        nh.includes('dorms') ||
        nh.includes('dormitorio') ||
        nh.includes('planta'))
    ) {
      mapping.typology = idx
    } else if (
      mapping.private_area === -1 &&
      (nh.includes('areaprivativa') ||
        nh.includes('areautil') ||
        nh.includes('area') ||
        nh.includes('m2') ||
        nh.includes('metragem'))
    ) {
      mapping.private_area = idx
    } else if (
      mapping.promotional_price === -1 &&
      (nh.includes('promocional') || nh.includes('promo') || nh.includes('desconto'))
    ) {
      mapping.promotional_price = idx
    } else if (
      mapping.sold_price === -1 &&
      (nh.includes('vendido') ||
        nh.includes('venda') ||
        nh.includes('realizado') ||
        nh.includes('fechamento'))
    ) {
      mapping.sold_price = idx
    } else if (
      mapping.table_price === -1 &&
      (nh.includes('tabela') ||
        nh.includes('valor') ||
        nh.includes('preco') ||
        nh.includes('avaliacao'))
    ) {
      mapping.table_price = idx
    } else if (
      mapping.unit_identifier === -1 &&
      (nh.includes('unidade') ||
        nh.includes('apto') ||
        nh.includes('lote') ||
        nh.includes('identificador') ||
        nh.includes('torre') ||
        nh.includes('numero'))
    ) {
      mapping.unit_identifier = idx
    } else if (
      mapping.status === -1 &&
      (nh.includes('status') || nh.includes('situacao') || nh.includes('disponibilidade'))
    ) {
      mapping.status = idx
    }
  })

  return mapping
}

/**
 * Converte linhas mapeadas em objetos SalesUnitItem válidos
 */
export function convertRowsToUnits(
  rows: string[][],
  mapping: ColumnMapping,
  defaultCategory = 'Residencial',
): SalesUnitItem[] {
  const result: SalesUnitItem[] = []

  rows.forEach((row, rowIdx) => {
    const getVal = (idx: number) => (idx >= 0 && row[idx] !== undefined ? row[idx].trim() : '')

    const cat = getVal(mapping.category) || defaultCategory
    const typology = getVal(mapping.typology) || 'Padrão'
    const area = parseFlexibleNumber(getVal(mapping.private_area))
    const tablePrice = parseFlexibleNumber(getVal(mapping.table_price))
    const promoPrice = parseFlexibleNumber(getVal(mapping.promotional_price))
    const soldPrice = parseFlexibleNumber(getVal(mapping.sold_price))
    const unitId = getVal(mapping.unit_identifier) || `Unidade ${rowIdx + 1}`
    const rawStatus = getVal(mapping.status).toLowerCase()

    let status: SalesUnitItem['status'] = 'disponivel'
    if (rawStatus.includes('vend')) status = 'vendida'
    else if (rawStatus.includes('reserv')) status = 'reservada'

    // Só inclui linha se tiver identificação ou metragem ou algum preço
    if (area > 0 || tablePrice > 0 || promoPrice > 0 || soldPrice > 0 || unitId) {
      result.push({
        id: `unit_${Date.now()}_${rowIdx}_${Math.random().toString(36).slice(2, 6)}`,
        category: cat,
        typology: typology || `${area ? `${area} m²` : 'Padrão'}`,
        private_area: area,
        table_price: tablePrice,
        promotional_price: promoPrice > 0 ? promoPrice : undefined,
        sold_price: soldPrice > 0 ? soldPrice : undefined,
        unit_identifier: unitId,
        status,
      })
    }
  })

  return result
}
