import pb from '@/lib/pocketbase/client'

// Serviço de gestão de usuários da equipe — endpoints restritos ao acesso mãe
// no backend (hooks /backend/v1/users-admin/*).

export type SimpleLevel = 'administrador' | 'visualizador'

export interface TeamUser {
  id: string
  name: string
  email: string
  role: string
  is_active: boolean
  is_master: boolean
  created: string
}

function extractErrorMessage(err: unknown): string {
  const anyErr = err as {
    response?: { message?: string }
    data?: { message?: string }
    message?: string
  }
  return (
    anyErr?.response?.message ||
    anyErr?.data?.message ||
    (typeof anyErr?.message === 'string' && anyErr.message ? anyErr.message : '') ||
    'Falha na operação. Tente novamente.'
  )
}

async function post<T>(url: string, body: unknown): Promise<T> {
  try {
    return (await pb.send(url, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    })) as T
  } catch (err) {
    throw new Error(extractErrorMessage(err))
  }
}

export const usersAdminService = {
  async list(): Promise<TeamUser[]> {
    try {
      const res = await pb.send('/backend/v1/users-admin/list', { method: 'GET' })
      return ((res as { items?: TeamUser[] }).items || []) as TeamUser[]
    } catch (err) {
      throw new Error(extractErrorMessage(err))
    }
  },

  create: (params: { name: string; email: string; password: string; level: SimpleLevel }) =>
    post<{ success: boolean; id: string }>('/backend/v1/users-admin/create', params),

  update: (params: {
    id: string
    name?: string
    email?: string
    password?: string
    level?: SimpleLevel
  }) => post<{ success: boolean }>('/backend/v1/users-admin/update', params),

  setActive: (params: { id: string; is_active: boolean }) =>
    post<{ success: boolean; is_active: boolean }>('/backend/v1/users-admin/set-active', params),
}
