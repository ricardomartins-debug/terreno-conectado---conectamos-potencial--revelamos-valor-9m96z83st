// Barra de busca por endereço/cidade/coordenadas (geocodificação Nominatim)
import { useState } from 'react'
import { Search, Loader2, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { geocodeAddress } from '@/services/geoService'

interface MapSearchBarProps {
  onResult: (lat: number, lng: number, label: string) => void
}

interface GeoResult {
  display_name: string
  lat: number
  lon: number
}

export function MapSearchBar({ onResult }: MapSearchBarProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeoResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [error, setError] = useState('')

  const handleSearch = async () => {
    const q = query.trim()
    if (!q) return

    // Coordenadas diretas: "lat, lng" ou "lat lng"
    const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/)
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1])
      const lng = parseFloat(coordMatch[2])
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        onResult(lat, lng, `${lat}, ${lng}`)
        setShowResults(false)
        return
      }
    }

    setIsLoading(true)
    setError('')
    try {
      const found = await geocodeAddress(q)
      setResults(found)
      setShowResults(true)
      if (found.length === 0) {
        setError('Nenhum resultado encontrado para esta busca.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na busca de endereço.')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePick = (r: GeoResult) => {
    onResult(r.lat, r.lon, r.display_name)
    setShowResults(false)
  }

  return (
    <div className="absolute top-3 left-3 z-[1000] w-[calc(100%-1.5rem)] max-w-md">
      <div className="flex gap-2 bg-white/95 backdrop-blur rounded-lg shadow-lg border border-slate-200 p-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="Buscar endereço, cidade ou lat, lng…"
          className="h-9 text-sm"
        />
        <Button size="sm" onClick={handleSearch} disabled={isLoading} className="h-9 px-3">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </Button>
      </div>

      {error && (
        <div className="mt-1 text-xs bg-white/95 rounded-md border border-amber-200 bg-amber-50 text-amber-700 px-3 py-2 shadow">
          {error}
        </div>
      )}

      {showResults && results.length > 0 && (
        <div className="mt-1 bg-white rounded-lg shadow-lg border border-slate-200 max-h-64 overflow-y-auto">
          {results.map((r, i) => (
            <button
              key={i}
              onClick={() => handlePick(r)}
              className="w-full text-left px-3 py-2.5 hover:bg-blue-50 border-b border-slate-100 last:border-0 flex items-start gap-2"
            >
              <MapPin className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <span className="text-xs text-slate-700 leading-snug">{r.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
