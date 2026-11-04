// Tipos do Mapa de Terrenos (Fase 1) — fonte única, espelham o schema PocketBase
// (coleções geo_features e geo_files, criadas pela migration 0014)
export interface GeoFeatureRecord {
  id: string
  land_id: string
  label: string
  geom_type: 'Polygon' | 'LineString' | 'Point'
  geometry: unknown // GeoJSON Geometry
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
  geojson: unknown // GeoJSON FeatureCollection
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

export type DrawTool = 'polygon' | 'rectangle' | 'circle' | 'line' | 'marker' | null

// Geometria desenhada no mapa que aguarda vinculação (a um terreno existente
// ou ao cadastro de um terreno novo pelo formulário)
export interface PendingMapGeometry {
  geometry: unknown // GeoJSON Geometry
  areaSqm: number
  perimeterM: number
}

export interface DrawLayerInfo {
  layerId: string
  label: string
  geomType: 'Polygon' | 'LineString' | 'Point'
  geometry: unknown
  areaSqm: number
  perimeterM: number
  landId: string | null
}
