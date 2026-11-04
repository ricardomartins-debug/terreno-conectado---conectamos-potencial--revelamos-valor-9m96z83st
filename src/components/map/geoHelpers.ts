// Auxiliares geográficos do Mapa de Terrenos (Fase 1) — funções usadas pelo MapView
// para geocodificar terrenos, converter camadas em GeoJSON e derivar medidas/rótulos.
import L from 'leaflet'
import type { Feature, Geometry } from 'geojson'
import type { Land } from '@/types/crm'
import type { GeoFeatureRecord } from '@/types/geo'
import { layerToFeature } from './geoLayerUtils'

// Cache local de geocodificação por endereço (evita chamadas repetidas ao Nominatim)
export const geoCache = new Map<string, L.LatLngExpression>()

// ---- Geocodificação (Nominatim / OpenStreetMap, sem chave de API) ----

export async function geocodeLand(land: Land): Promise<L.LatLngExpression | null> {
  const query = [land.address, land.city].filter(Boolean).join(', ')
  if (!query) return null
  try {
    const url =
      'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=' +
      encodeURIComponent(query)
    const res = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } })
    if (!res.ok) return null
    const results = (await res.json()) as Array<{ lat: string; lon: string }>
    if (!results.length) return null
    return [parseFloat(results[0].lat), parseFloat(results[0].lon)]
  } catch {
    return null
  }
}

// ---- GeoJSON / geometrias ----

// Lê a geometria salva no terreno (geo_features via land.geometry ou campo JSON)
export function parseLandGeometry(land: Land): Geometry | null {
  const raw = (land as unknown as Record<string, unknown>).geometry
  if (!raw) return null
  const parsed = safeParse(raw)
  if (!parsed) return null
  // Aceita Feature, FeatureCollection (primeira feature) ou geometria pura
  const geom = parsed as {
    type?: string
    geometry?: Geometry
    features?: Array<{ geometry: Geometry }>
  }
  if (geom.type === 'Feature' && geom.geometry) return geom.geometry
  if (geom.type === 'FeatureCollection' && geom.features?.length) return geom.features[0].geometry
  if ((parsed as Geometry).type) return parsed as Geometry
  return null
}

// Centro aproximado de uma geometria (média simples das coordenadas do primeiro anel)
export function centroidOf(geometry: Geometry): L.LatLngExpression | null {
  const coords = extractCoords(geometry)
  if (!coords) return null
  return [coords[1], coords[0]] as [number, number]
}

// Primeira coordenada [lng, lat] útil de uma geometria (qualquer tipo suportado)
export function extractCoords(geometry: Geometry): [number, number] | null {
  const g = geometry as { coordinates?: unknown; geometries?: Geometry[] }
  if (Array.isArray(g.coordinates)) {
    let c: unknown = g.coordinates
    // Desce até o primeiro par numérico [lng, lat]
    while (Array.isArray(c) && typeof c[0] !== 'number') c = c[0]
    if (Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number') {
      return [c[0] as number, c[1] as number]
    }
  }
  if (Array.isArray(g.geometries)) {
    for (const sub of g.geometries) {
      const found = extractCoords(sub)
      if (found) return found
    }
  }
  return null
}

// Parse tolerante de geometria salva no banco (objeto ou string JSON)
export function safeParse(raw: unknown): Geometry | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Geometry
    } catch {
      return null
    }
  }
  if (typeof raw === 'object' && (raw as Geometry).type) return raw as Geometry
  return null
}

// Arquivo de origem de uma feature importada (properties.geo_file_id)
export function geoFileIdOf(feature: GeoFeatureRecord): string | null {
  const props = feature.properties
  if (!props) return null
  const parsed: Record<string, unknown> | null =
    typeof props === 'string'
      ? ((safeParse(props) as unknown as Record<string, unknown> | null) ?? null)
      : ((props as unknown as Record<string, unknown>) ?? null)
  const id = parsed?.geo_file_id
  return typeof id === 'string' && id ? id : null
}

// Converte a camada de desenho ativa em Feature GeoJSON (reexportado por conveniência)
export function drawLayerToFeature(layer: L.Layer): Feature<Geometry> | null {
  return layerToFeature(layer)
}

// ---- Rótulos e marcadores ----

export function formatAreaLabel(totalArea?: number | string | null): string {
  const n = typeof totalArea === 'string' ? parseFloat(totalArea) : (totalArea ?? 0)
  if (!n || n <= 0) return ''
  if (n >= 10000) return `${(n / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ha`
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²`
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Marcador de terreno sem geometria (pin na cor da etapa + etiqueta nome/área)
export function addMarker(
  L: typeof import('leaflet'),
  group: L.LayerGroup,
  land: Land,
  position: L.LatLngExpression,
  color: string,
): void {
  const marker = L.marker(position, {
    icon: L.divIcon({
      className: '',
      html: `<div class="land-pin" style="--c:${color}"><span>${escapeHtml(land.code)}</span></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    }),
  })
  marker.bindTooltip(
    `<strong>${escapeHtml(land.name)}</strong>${formatAreaLabel(land.total_area) ? `<br>${formatAreaLabel(land.total_area)}` : ''}`,
    { direction: 'top', offset: [0, -10] },
  )
  marker.on('click', () => {
    // A ficha é aberta pelo callback do MapView (onSelectLandRef); aqui só sinaliza
    ;(marker as unknown as { __landId?: string }).__landId = land.id
  })
  group.addLayer(marker)
}
