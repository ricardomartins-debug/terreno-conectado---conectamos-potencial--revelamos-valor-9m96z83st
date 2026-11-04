// Tela "Mapa de Terrenos" — Leaflet + ESRI World Imagery / OSM, Geoman, importação KMZ e painel lateral
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as L from 'leaflet'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { useAuth } from '@/contexts/AuthContext'
import type { Land, Stage } from '@/types/crm'
import type { GeoFeatureRecord, GeoFileRecord, PendingMapGeometry } from '@/types/geo'
import type { GeoMeasurement } from '@/lib/geoMeasure'
import {
  parseGeoFile,
  exportToKml,
  totalAreaSqm,
  formatM2,
  formatHectares,
  formatMeters,
} from '@/services/geoImportExport'
import { measureFeature } from '@/lib/geoMeasure'
import { cn } from '@/lib/utils'
import { Upload, X } from 'lucide-react'
import { MapSidebar } from './MapSidebar'
import { addImportedFeature } from './geoLayers'
import { MapSearchBar } from './MapSearchBar'
import { layerToFeature, duplicateLayer, type DrawLayerInfo } from './geoLayerUtils'
import { useGeoman } from './useGeoman'
import { SaveFeatureDialog } from './MeasurePanel'
import { geoFileIdOf, safeParse } from './geoHelpers'
import {
  parseLandGeometry,
  centroidOf,
  extractCoords,
  geoCache,
  geocodeLand,
  addMarker,
  formatAreaLabel,
  escapeHtml,
} from './geoHelpers'
import { geoService } from '@/services/geoService'
import 'leaflet/dist/leaflet.css'
import '@/styles/geoman.css'

interface MapViewProps {
  lands: Land[]
  stages: Stage[]
  onSelectLand: (land: Land) => void
  onOpenNewLand: (geom: PendingMapGeometry) => void
}

const DEFAULT_CENTER: L.LatLngExpression = [-15.7942, -47.8822] // Brasília
const DEFAULT_ZOOM = 4

export function MapView({ lands, stages, onSelectLand, onOpenNewLand }: MapViewProps) {
  const { canEdit, isPartner } = useAuth()
  const canDraw = canEdit && !isPartner

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [baseLayer, setBaseLayer] = useState<'satellite' | 'streets'>('satellite')
  const [fullscreen, setFullscreen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Dados geográficos
  const [features, setFeatures] = useState<GeoFeatureRecord[]>([])
  const [files, setFiles] = useState<GeoFileRecord[]>([])
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)

  // Medida ativa / último desenho
  const [activeMeasure, setActiveMeasure] = useState<GeoMeasurement | null>(null)
  const [selectedDraw, setSelectedDraw] = useState<DrawLayerInfo | null>(null)
  const pendingSaveRef = useRef<DrawLayerInfo | null>(null)

  // Camadas Leaflet
  const landLayersRef = useRef<Map<string, L.LayerGroup>>(new Map())
  const importLayersRef = useRef<Map<string, L.LayerGroup>>(new Map())
  const labelMarkersRef = useRef<Map<string, L.Marker>>(new Map())

  const stageById = useMemo(() => {
    const m: Record<string, Stage> = {}
    for (const s of stages) m[s.id] = s
    return m
  }, [stages])

  // ---- Inicialização do mapa ----
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    let cancelled = false
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      if (cancelled || !containerRef.current || mapRef.current) return
      const map = L.map(containerRef.current, {
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        zoomControl: true,
        fullscreenControl: false,
      })
      mapRef.current = map
      setMapReady(true)
    })
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      setMapReady(false)
    }
  }, [])

  // ---- Troca de camada base ----
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      ;(map as any)._baseLayers = (map as any)._baseLayers || {}
      const cache = (map as any)._baseLayers
      if (!cache.satellite) {
        cache.satellite = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19, maxNativeZoom: 19, attribution: 'Esri, Maxar, Earthstar Geographics' },
        )
        cache.streets = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors',
        })
      }
      // Remove todas as camadas de tiles e adiciona a escolhida
      map.eachLayer((l: any) => {
        if (l instanceof L.TileLayer) map.removeLayer(l)
      })
      cache[baseLayer].addTo(map)
    })
  }, [baseLayer, mapReady])

  // ---- Carregar geometrias e arquivos do banco ----
  const reloadGeo = useCallback(async () => {
    try {
      const [f, fl] = await Promise.all([geoService.features.listAll(), geoService.files.listAll()])
      setFeatures(f)
      setFiles(fl)
    } catch (e) {
      console.error('Falha ao carregar dados geográficos:', e)
    }
  }, [])

  useEffect(() => {
    reloadGeo()
  }, [reloadGeo])

  // ---- Renderizar terrenos no mapa ----
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      // Limpa camadas anteriores
      for (const [, group] of landLayersRef.current) map.removeLayer(group)
      landLayersRef.current.clear()
      for (const [, mk] of labelMarkersRef.current) map.removeLayer(mk)
      labelMarkersRef.current.clear()

      for (const land of lands) {
        const stage = stageById[land.stage_id]
        const color = stage?.color || '#3b82f6'
        const group = L.layerGroup()

        const geometry = parseLandGeometry(land)
        if (geometry) {
          const geoLayer = L.geoJSON(geometry as any, {
            style: () => ({ color, fillColor: color, fillOpacity: 0.25, weight: 2 }),
            pointToLayer: (_f, latlng) =>
              L.circleMarker(latlng, { radius: 8, color, fillColor: color, fillOpacity: 0.6 }),
          })
          group.addLayer(geoLayer)
          // Etiqueta central do polígono
          const center = centroidOf(geometry)
          if (center) {
            const mk = L.marker(center, {
              icon: L.divIcon({
                className: '',
                html: `<div class="land-label" style="--c:${color}"><strong>${escapeHtml(land.name)}</strong><span>${escapeHtml(formatAreaLabel(land.total_area))}</span></div>`,
                iconSize: undefined,
              }),
              interactive: false,
              keyboard: false,
            })
            labelMarkersRef.current.set(land.id, mk)
            group.addLayer(mk)
          }
          // Clique no polígono abre a ficha
          geoLayer.on('click', () => onSelectLandRef.current(land))
        } else {
          // Sem geometria: geocodifica endereço (cache local para evitar chamadas repetidas)
          const key = `${land.address || ''}|${land.city || ''}`
          const cached = geoCache.get(key)
          if (cached) {
            addMarker(L, group, land, cached, color)
          } else if (key !== '|') {
            geocodeLand(land).then((pos) => {
              if (pos && mapRef.current) {
                geoCache.set(key, pos)
                addMarker(L, group, land, pos, color)
              }
            })
          }
        }
        group.addTo(map)
        landLayersRef.current.set(land.id, group)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lands, stages, mapReady])

  const onSelectLandRef = useRef(onSelectLand)
  onSelectLandRef.current = onSelectLand

  // ---- Desenho (Geoman) ----
  const { layersRef: drawLayers } = useGeoman({
    map: mapRef.current && mapReady ? mapRef.current : null,
    onCreate: (info) => {
      setActiveMeasure(info.measurement)
      setSelectedDraw(info)
      attachMeasureTooltip(info)
    },
    onEdit: (info) => {
      setActiveMeasure(info.measurement)
      if (selectedDraw?.layerId === info.layerId) setSelectedDraw(info)
      attachMeasureTooltip(info)
    },
    onDelete: () => {
      setActiveMeasure(null)
      setSelectedDraw(null)
    },
  })

  // Etiqueta de medida permanente sobre o desenho
  const attachMeasureTooltip = (info: DrawLayerInfo) => {
    const layer = info.layer as any
    if (layer?.bindTooltip && info.measurement.label) {
      layer.unbindTooltip()
      layer.bindTooltip(info.measurement.label, {
        permanent: true,
        direction: 'center',
        className: 'draw-measure-label',
      })
    }
  }

  // ---- Salvar desenho ----
  const [saveDialog, setSaveDialog] = useState<{ open: boolean; info: DrawLayerInfo | null }>({
    open: false,
    info: null,
  })
  const [savingFeature, setSavingFeature] = useState(false)

  // O PocketBase só aceita Polygon/LineString/Point no campo geom_type
  const normalizeGeomType = (t: string): 'Polygon' | 'LineString' | 'Point' => {
    if (t === 'Polygon' || t === 'LineString' || t === 'Point') return t
    if (t.startsWith('MultiPolygon')) return 'Polygon'
    if (t.startsWith('MultiLineString')) return 'LineString'
    return 'Point'
  }

  const handleSaveAsFeature = async (landId: string, label: string) => {
    const info = saveDialog.info
    if (!info || !landId) return
    try {
      setSavingFeature(true)
      await geoService.features.create({
        land_id: landId,
        geom_type: normalizeGeomType(info.feature.geometry.type),
        geometry: info.feature.geometry,
        label,
        area_sqm: info.measurement.area_sqm || null,
        perimeter_m: info.measurement.perimeter_m || info.measurement.line_length_m || null,
        source: 'draw',
        properties: { segments: info.measurement.segments },
      })
      setSaveDialog({ open: false, info: null })
      reloadGeo()
    } catch (e: any) {
      console.error(e)
      setImportMsg(`Falha ao salvar a área delimitada: ${e?.message || e}`)
    } finally {
      setSavingFeature(false)
    }
  }

  // ---- Importar arquivo ----
  const handleFileImport = async (file: File) => {
    setImporting(true)
    setImportMsg(null)
    try {
      const parsed = await parseGeoFile(file)
      if (!parsed.collection.features.length) {
        setImportMsg('Nenhum elemento geográfico encontrado no arquivo.')
        setImporting(false)
        return
      }
      // Cria o registro do arquivo: geojson (obrigatório) + o arquivo original como upload
      const formData = new FormData()
      formData.append('name', file.name)
      formData.append('source_format', parsed.type)
      formData.append('feature_count', String(parsed.collection.features.length))
      formData.append('is_visible', 'true')
      formData.append(
        'geojson',
        JSON.stringify({ type: 'FeatureCollection', features: parsed.collection.features }),
      )
      if (parsed.type !== 'geojson') {
        formData.append('file', file, file.name)
      }
      const record = await geoService.files.create(formData)
      // Cria as features vinculadas ao arquivo importado
      const created: GeoFeatureRecord[] = []
      for (const f of parsed.collection.features) {
        const m = measureFeature(f as Feature<Geometry>)
        const rec = await geoService.features.create({
          geom_type: normalizeGeomType(f.geometry.type),
          geometry: f.geometry,
          label: (f.properties?.name as string) || undefined,
          area_sqm: m.area_sqm || null,
          perimeter_m: m.perimeter_m || m.line_length_m || null,
          source: 'import',
          properties: {
            ...(f.properties || {}),
            geo_file_id: record.id,
          },
          notes: `Arquivo: ${file.name}`,
        })
        created.push(rec)
      }
      setFiles((prev) => [record, ...prev])
      setFeatures((prev) => [...prev, ...created])
      setImportMsg(`${parsed.collection.features.length} elemento(s) importado(s) de ${file.name}.`)
      // Zoom no conteúdo importado
      fitToFeatures(parsed.collection)
    } catch (e: any) {
      console.error(e)
      setImportMsg(`Falha na importação: ${e?.message || e}`)
    } finally {
      setImporting(false)
    }
  }

  const fitToFeatures = (fc: FeatureCollection) => {
    const map = mapRef.current
    if (!map) return
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      const gj = L.geoJSON(fc as any)
      const bounds = gj.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40] })
    })
  }

  // ---- Renderizar features importadas ----
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      // Remove camadas de importação antigas
      for (const [, g] of importLayersRef.current) map.removeLayer(g)
      importLayersRef.current.clear()

      // Agrupa features por arquivo de origem (properties.geo_file_id)
      const byFile = new Map<string, GeoFeatureRecord[]>()
      for (const f of features) {
        const fileId = geoFileIdOf(f)
        if (!fileId) continue
        const list = byFile.get(fileId) || []
        list.push(f)
        byFile.set(fileId, list)
      }
      for (const fileRec of files) {
        if (!fileRec.is_visible) continue
        const list = byFile.get(fileRec.id) || []
        if (!list.length) continue
        const group = L.layerGroup()
        for (const f of list) {
          const geom = safeParse(f.geometry)
          if (!geom) continue
          const label = f.label || 'Elemento'
          addImportedFeature(
            map,
            { type: 'Feature', properties: {}, geometry: geom },
            {
              layerGroup: group,
              label,
            },
          )
        }
        group.addTo(map)
        importLayersRef.current.set(fileRec.id, group)
      }
    })
  }, [features, files, mapReady])

  // ---- Renderizar áreas delimitadas salvas ----
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    import('leaflet').then((Lmod) => {
      const L = (Lmod.default ?? Lmod) as typeof L
      // Remove apenas as áreas delimitadas antigas (source=draw/import sem arquivo)
      for (const [key, g] of importLayersRef.current) {
        if (key.startsWith('feat:')) {
          map.removeLayer(g)
          importLayersRef.current.delete(key)
        }
      }
      for (const f of features) {
        if (geoFileIdOf(f)) continue // já renderizadas acima (por arquivo)
        const key = `feat:${f.id}`
        if (importLayersRef.current.has(key)) continue
        const geom = safeParse(f.geometry)
        if (!geom) continue
        const group = L.layerGroup()
        const layer = addImportedFeature(
          map,
          { type: 'Feature', properties: {}, geometry: geom },
          { layerGroup: group, label: f.label || 'Área delimitada' },
        )
        group.addTo(map)
        importLayersRef.current.set(key, group)
      }
    })
  }, [features, files, mapReady])

  // ---- Ações do painel: ligar/desligar, vincular, excluir, exportar, editar/excluir feature ----
  const toggleFileVisibility = async (file: GeoFileRecord) => {
    try {
      await geoService.files.update(file.id, { is_visible: !file.is_visible })
      setFiles((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, is_visible: !f.is_visible } : f)),
      )
    } catch (e) {
      console.error(e)
      setImportMsg('Falha ao alterar a visibilidade do arquivo.')
    }
  }

  const linkFile = async (file: GeoFileRecord, landId: string) => {
    try {
      await geoService.files.update(file.id, { land_id: landId || null })
      setFiles((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, land_id: landId || null } : f)),
      )
      setFeatures((prev) =>
        prev.map((f) => (geoFileIdOf(f) === file.id ? { ...f, land_id: landId || null } : f)),
      )
    } catch (e) {
      console.error(e)
      setImportMsg('Falha ao vincular o arquivo a um terreno.')
    }
  }

  const deleteFile = async (file: GeoFileRecord) => {
    if (!window.confirm(`Excluir o arquivo "${file.name}" e todas as suas geometrias?`)) return
    try {
      // Remove também as features importadas dele
      const related = features.filter((f) => geoFileIdOf(f) === file.id)
      for (const f of related) await geoService.features.delete(f.id)
      await geoService.files.delete(file.id)
      setFiles((prev) => prev.filter((f) => f.id !== file.id))
      setFeatures((prev) => prev.filter((f) => geoFileIdOf(f) !== file.id))
    } catch (e) {
      console.error(e)
      setImportMsg('Falha ao excluir o arquivo.')
    }
  }

  const exportFile = async (file: GeoFileRecord) => {
    try {
      const list = features.filter((f) => geoFileIdOf(f) === file.id)
      if (!list.length) {
        setImportMsg('Nenhuma geometria para exportar neste arquivo.')
        return
      }
      const fc: FeatureCollection = {
        type: 'FeatureCollection',
        features: list.map((f) => {
          const geom = safeParse(f.geometry) as Geometry
          let props: Record<string, unknown> = {}
          if (f.properties) {
            props =
              typeof f.properties === 'string'
                ? ((safeParse(f.properties) as unknown as Record<string, unknown>) ?? {})
                : (f.properties as unknown as Record<string, unknown>)
          }
          return { type: 'Feature', properties: props, geometry: geom } as Feature
        }),
      }
      exportToKml(fc, file.name.replace(/\.[^.]+$/, '') || 'camada')
    } catch (e) {
      console.error(e)
      setImportMsg('Falha ao exportar o arquivo em KML.')
    }
  }

  const editFeature = (feature: GeoFeatureRecord) => {
    const geom = safeParse(feature.geometry)
    const map = mapRef.current
    if (!geom || !map) return
    const gj = (window as any).L.geoJSON(geom)
    const b = gj.getBounds?.()
    if (b?.isValid()) map.fitBounds(b, { padding: [60, 60], maxZoom: 17 })
  }

  const deleteFeature = async (feature: GeoFeatureRecord) => {
    if (!window.confirm(`Excluir a geometria "${feature.label || feature.geom_type}"?`)) return
    try {
      await geoService.features.delete(feature.id)
      setFeatures((prev) => prev.filter((f) => f.id !== feature.id))
    } catch (e) {
      console.error(e)
      setImportMsg('Falha ao excluir a geometria.')
    }
  }

  // ---- Busca de endereço ----
  const handleSearch = async (query: string, isCoords: boolean) => {
    const map = mapRef.current
    if (!map) return
    if (isCoords) {
      const [lat, lng] = query.split(',').map((s) => parseFloat(s.trim()))
      if (!isNaN(lat) && !isNaN(lng)) {
        map.setView([lat, lng], 16)
        return
      }
    }
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=br`
    const res = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } })
    if (!res.ok) return
    const results = await res.json()
    if (results.length) {
      map.setView([parseFloat(results[0].lat), parseFloat(results[0].lon)], 15)
    }
  }

  // ---- Centralizar num terreno ----
  const focusLand = (land: Land) => {
    const map = mapRef.current
    if (!map) return
    const geometry = parseLandGeometry(land)
    if (geometry) {
      const gj = (window as any).L.geoJSON(geometry)
      const b = gj.getBounds()
      if (b.isValid()) {
        map.fitBounds(b, { padding: [60, 60], maxZoom: 17 })
        return
      }
    }
    // Marker: usa o cache de geocodificação
    const key = `${land.address || ''}|${land.city || ''}`
    const pos = geoCache.get(key)
    if (pos) {
      map.setView(pos, 16)
    } else {
      geocodeLand(land).then((p) => p && map.setView(p, 16))
    }
  }

  const openSaveDialog = (info: DrawLayerInfo) => {
    setSaveDialog({ open: true, info })
  }

  const startNewLandFromDraw = (info: DrawLayerInfo) => {
    const geom = info.feature.geometry
    // Centro aproximado do desenho (para pré-preencher coordenadas no cadastro)
    const coords = extractCoords(geom)
    const center = coords ? ([coords[1], coords[0]] as [number, number]) : undefined
    onOpenNewLand({
      geometry: geom,
      area_sqm: info.measurement.area_sqm || info.measurement.line_length_m || 0,
      perimeter_m: info.measurement.perimeter_m || info.measurement.line_length_m,
      center,
      measurement: info.measurement,
    })
  }

  return (
    <div className="h-full w-full flex">
      {/* Mapa */}
      <div className={sidebarOpen ? 'flex-1 relative' : 'flex-1 relative w-full'}>
        <div ref={containerRef} className="absolute inset-0 z-0" />

        {/* Barra de busca e controles */}
        <div className="absolute top-3 left-14 right-3 z-[500] flex flex-wrap items-center gap-2 pointer-events-none">
          <div className="pointer-events-auto flex-1 max-w-md">
            <MapSearchBar onResult={(lat, lng) => handleSearch(`${lat},${lng}`, true)} />
          </div>
          <div className="pointer-events-auto flex gap-1.5">
            <button
              onClick={() => setBaseLayer(baseLayer === 'satellite' ? 'streets' : 'satellite')}
              className="h-9 px-3 rounded-md bg-white shadow border border-slate-200 text-xs font-medium hover:bg-slate-50"
            >
              {baseLayer === 'satellite' ? '🛰️ Satélite' : '🗺️ Ruas'}
            </button>
            <button
              onClick={() => {
                const el = containerRef.current?.parentElement
                if (!el) return
                if (!document.fullscreenElement) {
                  el.requestFullscreen?.()
                  setFullscreen(true)
                } else {
                  document.exitFullscreen?.()
                  setFullscreen(false)
                }
              }}
              className="h-9 px-3 rounded-md bg-white shadow border border-slate-200 text-xs font-medium hover:bg-slate-50"
            >
              {fullscreen ? '⤢ Sair da tela cheia' : '⛶ Tela cheia'}
            </button>
          </div>
        </div>

        {/* Importar arquivo */}
        <div className="absolute top-14 left-14 z-[500] flex flex-wrap gap-2 pointer-events-none">
          <label
            className={cn(
              'pointer-events-auto h-9 px-3 rounded-md bg-white shadow border border-slate-200 text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer',
              !canDraw && 'opacity-50 pointer-events-none',
            )}
          >
            <input
              type="file"
              accept=".kml,.kmz,.geojson,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFileImport(f)
                e.target.value = ''
              }}
            />
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Importando…' : 'Subir KMZ'}
          </label>
          {!canDraw && (
            <span className="pointer-events-auto h-9 px-3 rounded-md bg-amber-50 border border-amber-200 text-amber-700 text-xs flex items-center">
              Visualizador: somente consulta
            </span>
          )}
          {importMsg && (
            <div className="pointer-events-auto h-9 px-3 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-xs flex items-center max-w-md truncate">
              {importMsg}
            </div>
          )}
        </div>

        {/* Painel de medida do último desenho */}
        {activeMeasure && (
          <div className="absolute bottom-6 left-14 z-[500] bg-white/95 rounded-lg shadow-lg border border-slate-200 p-3 max-w-xs text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Medidas do desenho</span>
              <button
                onClick={() => setActiveMeasure(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {activeMeasure.area_sqm > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Área</span>
                  <span className="font-medium">{formatM2(activeMeasure.area_sqm)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hectares</span>
                  <span className="font-medium">{formatHectares(activeMeasure.area_hectares)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Perímetro</span>
                  <span className="font-medium">{formatMeters(activeMeasure.perimeter_m)}</span>
                </div>
              </>
            )}
            {activeMeasure.line_length_m > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Distância</span>
                <span className="font-medium">{formatMeters(activeMeasure.line_length_m)}</span>
              </div>
            )}
            {activeMeasure.segments.length > 0 && (
              <details className="pt-1">
                <summary className="cursor-pointer text-slate-500">
                  Segmentos ({activeMeasure.segments.length})
                </summary>
                <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
                  {activeMeasure.segments.map((s) => (
                    <div key={s.index} className="flex justify-between text-[10px]">
                      <span className="text-slate-400">
                        {s.index + 1}: {s.from[1].toFixed(6)}, {s.from[0].toFixed(6)}
                      </span>
                      <span>{formatMeters(s.distance_m)}</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
            {activeMeasure.vertices.length > 0 && (
              <details>
                <summary className="cursor-pointer text-slate-500">
                  Vértices ({activeMeasure.vertices.length})
                </summary>
                <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
                  {activeMeasure.vertices.map((v) => (
                    <div key={v.index} className="text-[10px] text-slate-500 font-mono">
                      {v.index + 1}: {v.lat.toFixed(6)}, {v.lng.toFixed(6)}
                    </div>
                  ))}
                </div>
              </details>
            )}
            {canDraw && selectedDraw && (
              <div className="flex gap-1.5 pt-1 border-t border-slate-100">
                <button
                  onClick={() => openSaveDialog(selectedDraw)}
                  className="flex-1 h-7 rounded bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-700"
                >
                  Salvar
                </button>
                <button
                  onClick={() => {
                    const map = mapRef.current
                    if (!map) return
                    const dup = duplicateLayer(map, selectedDraw.layer)
                    if (dup) {
                      const m = measureFeature(dup.feature)
                      const info: DrawLayerInfo = {
                        layer: dup.layer,
                        feature: dup.feature,
                        measurement: m,
                        layerId: (dup.layer as any)._leaflet_id,
                      }
                      drawLayers.current.set(info.layerId, info)
                      attachMeasureTooltip(info)
                      setActiveMeasure(m)
                      setSelectedDraw(info)
                    }
                  }}
                  className="flex-1 h-7 rounded border border-slate-200 text-[11px] hover:bg-slate-50"
                >
                  Duplicar
                </button>
                <button
                  onClick={() => startNewLandFromDraw(selectedDraw)}
                  className="flex-1 h-7 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] hover:bg-emerald-100"
                >
                  Novo terreno
                </button>
              </div>
            )}
          </div>
        )}

        {/* Toggle painel lateral */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="absolute top-3 right-3 z-[500] h-9 px-3 rounded-md bg-white shadow border border-slate-200 text-xs font-medium hover:bg-slate-50"
          style={{ right: sidebarOpen ? 'calc(20rem + 12px)' : '12px' }}
        >
          {sidebarOpen ? 'Ocultar painel ›' : '‹ Painel'}
        </button>
      </div>

      {/* Painel lateral */}
      {sidebarOpen && (
        <div className="hidden md:block h-full">
          <MapSidebar
            lands={lands}
            stages={stages}
            features={features}
            files={files}
            canEdit={canDraw}
            onSelectLand={(land) => {
              focusLand(land)
              onSelectLand(land)
            }}
            onToggleFileVisibility={toggleFileVisibility}
            onLinkFile={linkFile}
            onDeleteFile={deleteFile}
            onExportFile={exportFile}
            onEditFeature={editFeature}
            onDeleteFeature={deleteFeature}
          />
        </div>
      )}

      {/* Diálogo de salvar área delimitada vinculada a um terreno */}
      <SaveFeatureDialog
        open={saveDialog.open}
        lands={lands}
        saving={savingFeature}
        onClose={() => setSaveDialog({ open: false, info: null })}
        onSave={handleSaveAsFeature}
      />
    </div>
  )
}
