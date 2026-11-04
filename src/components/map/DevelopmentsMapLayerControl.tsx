import React, { useState } from 'react'
import { Building2, Eye, EyeOff, Filter, Check } from 'lucide-react'
import type { Development } from '@/types/market'

interface DevelopmentsMapLayerControlProps {
  developments: Development[]
  visible: boolean
  onToggleVisible: () => void
  selectedCategory: string
  onSelectCategory: (cat: string) => void
  availableCategories: string[]
  onFocusDevelopment: (dev: Development) => void
}

export function DevelopmentsMapLayerControl({
  developments,
  visible,
  onToggleVisible,
  selectedCategory,
  onSelectCategory,
  availableCategories,
  onFocusDevelopment,
}: DevelopmentsMapLayerControlProps) {
  const [openFilter, setOpenFilter] = useState(false)

  const devsWithCoords = developments.filter((d) => d.lat && d.lng)

  return (
    <div className="relative">
      <div className="flex items-center h-10 p-1 rounded-xl bg-[#0b1220]/95 backdrop-blur border border-indigo-500/40 shadow-lg shadow-black/40">
        <button
          type="button"
          onClick={onToggleVisible}
          className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap border ${
            visible
              ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-300'
              : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
          }`}
          title={
            visible
              ? 'Ocultar marcadores de empreendimentos'
              : 'Exibir marcadores de empreendimentos'
          }
        >
          <Building2 className="w-3.5 h-3.5 text-indigo-400" />
          <span>Empreendimentos ({devsWithCoords.length})</span>
          {visible ? (
            <Eye className="w-3 h-3 text-indigo-400" />
          ) : (
            <EyeOff className="w-3 h-3 text-slate-500" />
          )}
        </button>

        {visible && (
          <button
            type="button"
            onClick={() => setOpenFilter((v) => !v)}
            className={`h-8 w-8 ml-1 rounded-lg flex items-center justify-center transition-colors border ${
              selectedCategory !== 'all'
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
            title="Filtrar empreendimentos por categoria"
          >
            <Filter className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Popover flutuante de filtro de categorias */}
      {visible && openFilter && (
        <div className="absolute top-12 right-0 z-[1100] w-64 p-2.5 rounded-xl bg-[#0b1220]/98 backdrop-blur border border-indigo-500/30 shadow-2xl shadow-black/70 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-slate-200 font-semibold">
            <span>Filtrar por Categoria</span>
            <button
              type="button"
              onClick={() => setOpenFilter(false)}
              className="text-slate-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1 max-h-56 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all')
                setOpenFilter(false)
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-indigo-600 text-white font-medium'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <span>Todas as categorias</span>
              {selectedCategory === 'all' && <Check className="w-3.5 h-3.5" />}
            </button>

            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onSelectCategory(cat)
                  setOpenFilter(false)
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="truncate pr-2">{cat}</span>
                {selectedCategory === cat && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            ))}
          </div>

          {devsWithCoords.length > 0 && (
            <div className="mt-2 pt-2 border-t border-white/10">
              <span className="text-[10px] text-slate-400 block mb-1">Localizar no mapa:</span>
              <div className="max-h-28 overflow-y-auto space-y-0.5">
                {devsWithCoords.slice(0, 8).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onFocusDevelopment(d)
                      setOpenFilter(false)
                    }}
                    className="w-full text-left truncate px-2 py-1 rounded text-[11px] text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    • {d.name} ({d.city})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
