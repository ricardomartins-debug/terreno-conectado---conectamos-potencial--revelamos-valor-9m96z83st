export type DevelopmentStage = 'lancamento' | 'em_obras' | 'pronto' | 'futuro_lancamento'

export interface Development {
  id: string
  name: string
  builder?: string
  developer?: string
  city: string
  neighborhood?: string
  address?: string
  state?: string
  zip_code?: string
  region?: string
  lat?: number | null
  lng?: number | null
  stage?: DevelopmentStage
  launch_year?: number | null
  delivery_date?: string
  notes?: string
  website_url?: string
  created_by_name?: string
  created: string
  updated: string
  // Virtual / enriquecido no cliente
  latest_table?: DevelopmentSalesTable | null
  tables_count?: number
}

export type SalesTableSourceType = 'manual' | 'import_csv' | 'import_excel'

export type UnitStatus = 'disponivel' | 'vendida' | 'reservada' | 'outros'

export interface SalesUnitItem {
  id: string
  category: string // ex: "Minha Casa Minha Vida", "SBPE", "Médio Padrão", "Vertical", etc.
  typology: string // ex: "2 dorms / 45 m² / 1 vaga"
  private_area: number // m²
  table_price: number // R$ preço de tabela
  promotional_price?: number // R$ promocional
  sold_price?: number // R$ efetivamente vendido
  unit_identifier?: string // ex: "Torre A - 104"
  status?: UnitStatus
  notes?: string
}

export interface DevelopmentSalesTable {
  id: string
  development_id: string
  version_name: string
  reference_date: string // YYYY-MM-DD
  source_type: SalesTableSourceType
  source_file_name?: string
  units_count: number
  units_data: SalesUnitItem[]
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

// Estatísticas agregadas calculadas por tipo de preço (Tabela, Promocional, Vendido)
export interface MetricSummary {
  count: number // contagem de amostras válidas
  developmentsCount: number // quantidade de empreendimentos distintos
  avgSqm: number // média por m²
  medianSqm: number // mediana por m²
  minSqm: number // mínimo por m²
  maxSqm: number // máximo por m²
  avgTotal: number // média de valor total
}

export interface CategoryRegionAnalysis {
  category: string
  city: string
  neighborhood: string // '' ou nome do bairro
  latestTableDate?: string // data da tabela mais recente deste recorte
  developmentsCount: number
  unitsCount: number
  tablePriceStats: MetricSummary | null
  promotionalPriceStats: MetricSummary | null
  soldPriceStats: MetricSummary | null
}

export type MarketAnalysisGroup = CategoryRegionAnalysis
