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
      setUser(pb.authStore.record as unknown as User)
    }
    setIsLoading(false)

    const unsubscribe = pb.authStore.onChange((_, record) => {
      setUser(record as unknown as User | null)
    })

    return () => {
      unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string) => {
    const authData = await pb.collection('users').authWithPassword(email, password)
    setUser(authData.record as unknown as User)
  }

  const logout = () => {
    pb.authStore.clear()
    setUser(null)
  }

  const role: UserRole = user?.role || 'admin'
  const isPartner = role === 'parceiro'
  const canEdit = role === 'admin' || role === 'gestor' || role === 'colaborador'
  const canViewSensitiveDocs = role === 'admin' || role === 'gestor'

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        role,
        isPartner,
        canEdit,
        canViewSensitiveDocs,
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
