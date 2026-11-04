// Hook de gerenciamento do mapa Leaflet do "Mapa de Terrenos"
import { useEffect, useRef, useState, useCallback } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type BaseLayerKey = 'satellite' | 'streets'

export const BASE_LAYERS: Record<
  BaseLayerKey,
  { name: string; url: string; attribution: string; maxZoom: number }
> = {
  satellite: {
    name: 'Satélite (ESRI World Imagery)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — Fonte: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  streets: {
    name: 'Ruas (OpenStreetMap)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  },
}

export function useLeafletMap(containerId: string) {
  const mapRef = useRef<L.Map | null>(null)
  const baseLayerRef = useRef<L.TileLayer | null>(null)
  const [baseKey, setBaseKey] = useState<BaseLayerKey>('satellite')
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const container = document.getElementById(containerId)
    if (!container || mapRef.current) return

    const map = L.map(containerId, {
      center: [-15.79, -47.88], // Centro do Brasil
      zoom: 4,
      zoomControl: true,
      attributionControl: true,
    })
    mapRef.current = map

    const cfg = BASE_LAYERS.satellite
    baseLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map)

    // Escala
    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(map)

    setIsReady(true)

    return () => {
      map.remove()
      mapRef.current = null
      baseLayerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerId])

  const switchBase = useCallback((key: BaseLayerKey) => {
    const map = mapRef.current
    if (!map) return
    if (baseLayerRef.current) map.removeLayer(baseLayerRef.current)
    const cfg = BASE_LAYERS[key]
    baseLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    })
    baseLayerRef.current.addTo(map)
    setBaseKey(key)
  }, [])

  const flyTo = useCallback((lat: number, lng: number, zoom?: number) => {
    const map = mapRef.current
    if (!map) return
    map.flyTo([lat, lng], zoom ?? map.getZoom(), { duration: 0.8 })
  }, [])

  const fitBounds = useCallback((bounds: L.LatLngBoundsExpression) => {
    mapRef.current?.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 })
  }, [])

  return { mapRef, baseKey, switchBase, flyTo, fitBounds, isReady }
}
