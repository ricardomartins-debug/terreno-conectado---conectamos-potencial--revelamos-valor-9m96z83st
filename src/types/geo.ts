// Tipos do Mapa de Terrenos (Fase 1) — espelham o schema PocketBase
export interface GeoFeatureRecord {
  id: string
  land_id: string
  label: string
  geom_type: 'Polygon' | 'LineString' | 'Point'
  geometry: unknown
  properties?: Record<string, unknown>
  area_sqm?: number
  perimeter_m?: number
  source?: 'draw' | 'import'
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

export interface GeoFileRecord {
  id: string
  land_id: string
  name: string
  file?: string
  geojson: unknown
  is_visible?: boolean
  feature_count?: number
  source_format?: 'kml' | 'kmz' | 'geojson'
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

export interface MapLandItem {
  land: import('@/types/crm').Land
  stage?: import('@/types/crm').Stage
  features: GeoFeatureRecord[]
  files: GeoFileRecord[]
}

export type DrawTool = 'polygon' | 'rectangle' | 'circle' | 'line' | 'marker' | 'freehand' | null
