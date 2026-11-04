import React, { createContext, useContext, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import type { User, UserRole } from '@/types/crm'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  role: UserRole
  isPartner: boolean
  canEdit: boolean
  canViewSensitiveDocs: boolean
  /** Verdadeiro somente para o acesso mãe (Administrador principal da instalação) */
  isMaster: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Verificar sessão existente
    if (pb.authStore.isValid && pb.authStore.record) {
      const record = pb.authStore.record as unknown as User & { is_active?: boolean }
      // Usuário desativado não mantém sessão aberta
      if (record.is_active === false) {
        pb.authStore.clear()
        setUser(null)
      } else {
        setUser(record)
      }
    }
    setIsLoading(false)

    const unsubscribe = pb.authStore.onChange((_, record) => {
      const rec = record as unknown as (User & { is_active?: boolean }) | null
      if (rec && rec.is_active === false) {
        pb.authStore.clear()
        setUser(null)
      } else {
        setUser(rec)
      }
    })

    return () => {
      unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string) => {
    const authData = await pb.collection('users').authWithPassword(email, password)
    const record = authData.record as unknown as User & { is_active?: boolean }
    // Bloqueio imediato de conta desativada (o backend também bloqueia via hook)
    if (record.is_active === false) {
      pb.authStore.clear()
      throw new Error(
        'Este usuário está desativado. Procure o administrador principal (acesso mãe).',
      )
    }
    setUser(record)
  }

  const logout = () => {
    pb.authStore.clear()
    setUser(null)
  }

  const role: UserRole = user?.role || 'admin'
  const isPartner = role === 'parceiro'
  const canEdit = role === 'admin' || role === 'gestor' || role === 'colaborador'
  const canViewSensitiveDocs = role === 'admin' || role === 'gestor'
  const isMaster = Boolean((user as (User & { is_master?: boolean }) | null)?.is_master)

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        role,
        isPartner,
        canEdit,
        canViewSensitiveDocs,
        isMaster,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
