import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  LayoutDashboard,
  KanbanSquare,
  MapPinned,
  Map,
  ListFilter,
  Users2,
  UserCog,
  Handshake,
  CalendarCheck2,
  FileSpreadsheet,
  Mail,
  Settings,
  PlusCircle,
  LogOut,
  Building2,
  Menu,
  X,
  UserCheck,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LogoMark } from '@/components/brand/LogoMark'

export type NavTab =
  | 'kanban'
  | 'lands_map'
  | 'market_intelligence'
  | 'all_lands'
  | 'table'
  | 'dashboard'
  | 'owners'
  | 'partners'
  | 'tasks'
  | 'reports'
  | 'email_history'
  | 'partners_portal'
  | 'settings'
  | 'users'
  | 'municipalities'

interface AppSidebarProps {
  currentTab: NavTab
  onSelectTab: (tab: NavTab) => void
  onOpenNewLandModal: () => void
  landsCount?: number
  pendingTasksCount?: number
}

export function AppSidebar({
  currentTab,
  onSelectTab,
  onOpenNewLandModal,
  landsCount = 0,
  pendingTasksCount = 0,
}: AppSidebarProps) {
  const { user, logout, role, isPartner, isMaster } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Itens de navegação filtrados conforme o perfil do usuário logado.
  // Parceiro logado vê apenas a carteira permitida (Painel Kanban e Todos os Terrenos),
  // sem acesso a Dashboard, Proprietários, Configurações, Tarefas ou Relatórios.
  const allNavItems = [
    {
      id: 'kanban' as NavTab,
      label: isPartner ? 'Minha Carteira Liberada' : 'Painel de Terrenos',
      icon: KanbanSquare,
      badge: landsCount > 0 ? String(landsCount) : undefined,
    },
    {
      id: 'lands_map' as NavTab,
      label: 'Mapa de Terrenos',
      icon: Map,
    },
    {
      id: 'market_intelligence' as NavTab,
      label: 'Inteligência de Mercado',
      icon: Building2,
      hideForPartner: true,
    },
    {
      id: 'all_lands' as NavTab,
      label: isPartner ? 'Lista de Terrenos' : 'Todos os Terrenos',
      icon: ListFilter,
    },
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard',
      icon: LayoutDashboard,
      hideForPartner: true,
    },
    {
      id: 'owners' as NavTab,
      label: 'Proprietários',
      icon: Users2,
      hideForPartner: true,
    },
    {
      id: 'partners' as NavTab,
      label: 'Parceiros',
      icon: Handshake,
      hideForPartner: true,
    },
    {
      id: 'tasks' as NavTab,
      label: 'Tarefas e Agenda',
      icon: CalendarCheck2,
      badge: pendingTasksCount > 0 ? String(pendingTasksCount) : undefined,
      badgeVariant: 'destructive' as const,
      hideForPartner: true,
    },
    {
      id: 'reports' as NavTab,
      label: 'Relatórios',
      icon: FileSpreadsheet,
      hideForPartner: true,
    },
    {
      id: 'municipalities' as NavTab,
      label: 'Municípios',
      icon: MapPinned,
      hideForPartner: true,
      adminGestorOnly: true,
    },
    {
      id: 'email_history' as NavTab,
      label: 'Histórico de E-mails',
      icon: Mail,
      hideForPartner: true,
    },
    {
      id: 'settings' as NavTab,
      label: 'Configurações',
      icon: Settings,
      hideForPartner: true,
    },
  ]

  const navItems = (
    isPartner ? allNavItems.filter((item) => !item.hideForPartner) : allNavItems
  ).filter(
    (item) =>
      !(
        'adminGestorOnly' in item &&
        item.adminGestorOnly &&
        !(role === 'admin' || role === 'gestor' || isMaster)
      ),
  )

  // Aba "Usuários" existe somente para o acesso mãe (Administrador principal).
  const masterNavItems = isMaster
    ? [
        {
          id: 'users' as NavTab,
          label: 'Usuários',
          icon: UserCog,
        },
      ]
    : []
  navItems.push(...masterNavItems)

  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab)
    setMobileOpen(false)
  }

  const roleLabels: Record<string, string> = {
    admin: 'Administrador',
    gestor: 'Gestor',
    colaborador: 'Colaborador',
    consulta: 'Consulta',
    parceiro: 'Portal do Parceiro',
  }

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="lg:hidden flex items-center justify-between bg-brand-papel-light border-b border-brand-line px-4 py-3 sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-5 w-auto" strokeColor="#1C1C1C" dotColor="#B4552D" />
          <div className="leading-tight">
            <span className="block text-[13px] font-semibold text-brand-grafite uppercase tracking-[0.3em]">
              Terreno Conectado
            </span>
            <span className="block text-[8px] text-brand-grafite-muted tracking-wide font-medium">
              by SOMA Inteligência Imobiliária
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={onOpenNewLandModal}
            className="bg-brand-terracota hover:bg-brand-terracota-hover text-white text-xs h-8 px-2.5 gap-1 shadow-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Novo Terreno
          </Button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-1.5 rounded-md text-brand-grafite-muted hover:bg-brand-papel hover:text-brand-grafite"
            aria-label="Abrir menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Backdrop for mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-brand-grafite/40 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-64 bg-brand-papel border-r border-brand-line flex flex-col transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-brand-line bg-brand-papel-light/70">
          <div className="flex items-center gap-3">
            <LogoMark className="h-8 w-auto" strokeColor="#1C1C1C" dotColor="#B4552D" />
            <div className="min-w-0">
              <h1 className="font-semibold text-[15px] leading-tight text-brand-grafite uppercase tracking-[0.3em]">
                Terreno
                <br />
                Conectado
              </h1>
              <p className="mt-1 text-[9px] text-brand-grafite-muted tracking-wide font-medium">
                by SOMA Inteligência Imobiliária
              </p>
            </div>
          </div>
        </div>

        {/* Action Button: + Novo Terreno (Apenas para equipe interna) */}
        {!isPartner && (
          <div className="p-3">
            <Button
              onClick={() => {
                onOpenNewLandModal()
                setMobileOpen(false)
              }}
              className="w-full bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-xs font-medium py-2 h-10 gap-2 justify-center transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Novo Terreno</span>
            </Button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = currentTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-terracota/12 text-brand-terracota shadow-2xs font-semibold'
                    : 'text-brand-grafite-muted hover:text-brand-grafite hover:bg-brand-papel-light'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-terracota' : 'text-brand-grafite-muted/80'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <Badge
                    variant={item.badgeVariant || (isActive ? 'default' : 'secondary')}
                    className={`text-[11px] px-1.5 py-0 h-5 font-semibold ${
                      isActive
                        ? 'bg-brand-terracota text-white hover:bg-brand-terracota'
                        : 'bg-brand-papel-dark text-brand-grafite'
                    }`}
                  >
                    {item.badge}
                  </Badge>
                )}
              </button>
            )
          })}
        </nav>

        {/* User profile & Logout */}
        <div className="p-3 border-t border-brand-line bg-brand-papel-light/80">
          <div className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-white border border-brand-line shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-brand-terracota/15 text-brand-terracota flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brand-grafite truncate leading-tight">
                  {user?.name || 'Ricardo Martins'}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-brand-grafite-muted font-medium">
                  <UserCheck className="w-2.5 h-2.5 text-brand-terracota" />
                  <span className="truncate">
                    {isMaster ? 'Acesso mãe' : roleLabels[role] || 'Administrador'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isMaster && <ShieldCheck className="w-4 h-4 text-brand-terracota" />}
              <button
                onClick={logout}
                title="Sair do sistema"
                className="p-1.5 rounded-md text-brand-grafite-muted hover:text-red-700 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
