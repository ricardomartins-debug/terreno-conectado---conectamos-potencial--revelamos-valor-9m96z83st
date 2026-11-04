import React, { useState } from 'react'
import type { Land, Stage } from '@/types/crm'
import { LandCard } from './LandCard'
import { formatCurrencyCompact, formatAreaCompact } from '@/lib/formatters'
import { Plus } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

interface KanbanColumnProps {
  stage: Stage
  stages?: Stage[]
  lands: Land[]
  onLandClick: (land: Land) => void
  onAddLandInStage: (stageId: string) => void
  onDropLand: (landId: string, targetStageId: string) => void
  onSendEmail?: (land: Land) => void
}

export function KanbanColumn({
  stage,
  stages,
  lands,
  onLandClick,
  onAddLandInStage,
  onDropLand,
  onSendEmail,
}: KanbanColumnProps) {
  const { canEdit } = useAuth()
  const [isOver, setIsOver] = useState(false)

  // Totais da coluna
  const totalValue = lands.reduce((acc, curr) => acc + (curr.total_price || 0), 0)
  const totalArea = lands.reduce((acc, curr) => acc + (curr.total_area || 0), 0)

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (!isOver) setIsOver(true)
  }

  const handleDragLeave = () => {
    setIsOver(false)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsOver(false)
    const landId = e.dataTransfer.getData('text/plain')
    if (landId) {
      onDropLand(landId, stage.id)
    }
  }

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, landId: string) => {
    e.dataTransfer.setData('text/plain', landId)
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col w-[300px] shrink-0 rounded-2xl bg-slate-100/70 border transition-all duration-150 max-h-[calc(100vh-170px)] ${
        isOver ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20' : 'border-slate-200/80'
      }`}
    >
      {/* Cabeçalho da Coluna com indicador visual */}
      <div className="p-3 border-b border-slate-200/60 bg-white/70 rounded-t-2xl backdrop-blur-xs">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: stage.color || '#3B82F6' }}
            />
            <h3
              className="font-bold text-xs text-slate-800 truncate leading-tight uppercase tracking-wide"
              title={stage.name}
            >
              {stage.name}
            </h3>
          </div>
          <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
            {lands.length}
          </span>
        </div>

        {/* Resumo da Coluna: Valor Total & Área */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span title={`Valor total nesta etapa: ${totalValue.toLocaleString('pt-BR')}`}>
            {totalValue > 0 ? formatCurrencyCompact(totalValue) : 'R$ 0'}
          </span>
          <span title={`Área total: ${totalArea.toLocaleString('pt-BR')} m²`}>
            {totalArea > 0 ? formatAreaCompact(totalArea) : '0 m²'}
          </span>
        </div>
      </div>

      {/* Lista de Cards com Scroll vertical */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 min-h-[140px]">
        {lands.map((land) => {
          const actualStage =
            land.stage_id && stages ? stages.find((s) => s.id === land.stage_id) || stage : stage
          return (
            <div key={land.id}>
              <LandCard
                land={land}
                stage={actualStage}
                onClick={() => onLandClick(land)}
                onDragStart={handleDragStart}
                onSendEmail={onSendEmail}
              />
            </div>
          )
        })}

        {lands.length === 0 && (
          <div className="h-28 border border-dashed border-slate-300/80 rounded-xl flex items-center justify-center text-xs text-slate-400 bg-white/40">
            Arraste um terreno até aqui
          </div>
        )}
      </div>

      {/* Botão de Adição Rápida na Etapa (somente quem edita) */}
      {canEdit && (
        <div className="p-2 border-t border-slate-200/40 bg-white/40 rounded-b-2xl">
          <button
            onClick={() => onAddLandInStage(stage.id)}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 hover:bg-white py-1.5 rounded-lg border border-transparent hover:border-slate-200 transition-colors font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar nesta etapa</span>
          </button>
        </div>
      )}
    </div>
  )
}
