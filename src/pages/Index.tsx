import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { LoginScreen } from '@/components/LoginScreen'
import { AppSidebar, type NavTab } from '@/components/AppSidebar'
import { KanbanBoard } from '@/components/kanban/KanbanBoard'
import { LandFormModal } from '@/components/lands/LandFormModal'
import { LandDetailsSheet } from '@/components/lands/LandDetailsSheet'
import { DashboardView } from '@/components/views/DashboardView'
import { TableView } from '@/components/views/TableView'
import { SettingsView } from '@/components/views/SettingsView'
import { OwnersView, PartnersView, TasksView, ReportsView } from '@/components/views/OtherViews'
import { stagesService, landsService, tasksService, settingsService } from '@/services/crmService'
import type { Land, Stage, LandTask, ProductOptionsSetting } from '@/types/crm'
import { Loader2 } from 'lucide-react'

export default function Index() {
  const { user, isLoading: authLoading } = useAuth()

  // Navegação
  const [currentTab, setCurrentTab] = useState<NavTab>('kanban')

  // Estado dos dados
  const [stages, setStages] = useState<Stage[]>([])
  const [lands, setLands] = useState<Land[]>([])
  const [tasks, setTasks] = useState<LandTask[]>([])
  const [productOptions, setProductOptions] = useState<ProductOptionsSetting>({
    categories: [
      'Residencial',
      'Condomínio',
      'Loteamento',
      'Vertical',
      'Minha Casa Minha Vida',
      'Comercial',
      'Misto',
      'Outros',
    ],
    tiers: ['Econômica', 'Média', 'Média-Alta', 'Alto Padrão'],
  })
  const [dataLoading, setDataLoading] = useState(true)

  // Estado dos Modais
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingLand, setEditingLand] = useState<Land | null>(null)
  const [defaultStageIdForNew, setDefaultStageIdForNew] = useState<string | undefined>(undefined)

  // Ficha Detalhada (Painel Lateral Amplo)
  const [selectedLandForDetails, setSelectedLandForDetails] = useState<Land | null>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Carregar dados centrais
  const loadInitialData = useCallback(async () => {
    if (!user) return
    setDataLoading(true)
    try {
      const [stagesData, landsData, tasksData, prodData] = await Promise.all([
        stagesService.list(),
        landsService.list(),
        tasksService.list(),
        settingsService.getProductOptions(),
      ])
      setStages(stagesData)
      setLands(landsData)
      setTasks(tasksData)
      setProductOptions(prodData)

      // Se havia um terreno aberto nos detalhes, atualizar seus dados
      if (selectedLandForDetails) {
        const fresh = landsData.find((l) => l.id === selectedLandForDetails.id)
        if (fresh) setSelectedLandForDetails(fresh)
      }
    } catch (err) {
      console.error('Falha ao carregar dados do CRM:', err)
    } finally {
      setDataLoading(false)
    }
  }, [user, selectedLandForDetails?.id])

  useEffect(() => {
    if (user) {
      loadInitialData()
    }
  }, [user])

  // Abertura do Modal de Novo Terreno
  const handleOpenNewLand = (defaultStageId?: string) => {
    setEditingLand(null)
    setDefaultStageIdForNew(defaultStageId)
    setIsFormOpen(true)
  }

  // Abertura de Edição
  const handleEditLand = (land: Land) => {
    setEditingLand(land)
    setIsFormOpen(true)
  }

  // Abertura da Ficha Completa
  const handleSelectLand = (land: Land) => {
    setSelectedLandForDetails(land)
    setIsDetailsOpen(true)
  }

  // Se não autenticado, renderizar Login corporativo
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  const pendingTasksCount = tasks.filter((t) => !t.is_completed).length

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans antialiased text-slate-800">
      {/* Barra Lateral Corporativa */}
      <AppSidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewLandModal={() => handleOpenNewLand()}
        landsCount={lands.filter((l) => !l.is_archived).length}
        pendingTasksCount={pendingTasksCount}
      />

      {/* Conteúdo Principal com Barra de Rolagem */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1700px] w-full mx-auto">
          {currentTab === 'kanban' && (
            <KanbanBoard
              stages={stages}
              lands={lands.filter((l) => !l.is_archived)}
              isLoading={dataLoading}
              onRefresh={loadInitialData}
              onLandClick={handleSelectLand}
              onOpenNewLandModal={handleOpenNewLand}
            />
          )}

          {currentTab === 'all_lands' && (
            <TableView
              lands={lands}
              stages={stages}
              onSelectLand={handleSelectLand}
              onOpenNewLand={() => handleOpenNewLand()}
            />
          )}

          {currentTab === 'dashboard' && (
            <DashboardView
              lands={lands}
              stages={stages}
              tasks={tasks}
              onSelectLand={handleSelectLand}
              onOpenNewLand={() => handleOpenNewLand()}
            />
          )}

          {currentTab === 'owners' && (
            <OwnersView
              lands={lands.filter((l) => !l.is_archived)}
              onSelectLand={handleSelectLand}
            />
          )}

          {currentTab === 'partners' && (
            <PartnersView
              lands={lands.filter((l) => !l.is_archived)}
              onSelectLand={handleSelectLand}
            />
          )}

          {currentTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onRefresh={loadInitialData}
              onSelectLand={handleSelectLand}
              lands={lands}
            />
          )}

          {currentTab === 'reports' && (
            <ReportsView
              lands={lands.filter((l) => !l.is_archived)}
              onSelectLand={handleSelectLand}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsView
              stages={stages}
              productOptions={productOptions}
              onRefreshStages={loadInitialData}
              onRefreshOptions={loadInitialData}
            />
          )}
        </div>
      </main>

      {/* Modal Completo de Cadastro / Edição de Terrenos (8 Seções) */}
      <LandFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSaved={loadInitialData}
        initialData={editingLand}
        defaultStageId={defaultStageIdForNew}
        stages={stages}
        productCategories={productOptions.categories}
        productTiers={productOptions.tiers}
      />

      {/* Ficha Completa do Terreno (Painel Lateral Amplo com Anexos, Propostas, Tarefas e Histórico) */}
      <LandDetailsSheet
        land={selectedLandForDetails}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onEdit={(landToEdit) => {
          setIsDetailsOpen(false)
          handleEditLand(landToEdit)
        }}
        onRefreshBoard={loadInitialData}
        stages={stages}
      />
    </div>
  )
}
