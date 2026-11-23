// Serviço do fluxo "Esqueci minha senha" — chama as rotas do pb_hooks
// (/backend/v1/password-reset/*) direto no PocketBase, sem auth.
import pb from '@/lib/pocketbase/client'

export interface PasswordResetResponse {
  sent?: boolean
  valid?: boolean
  message: string
}

const callResetRoute = async (path: string, body: Record<string, string>) => {
  // pb.send já prefixa com o VITE_POCKETBASE_URL; /backend/v1/ é rota do hook.
  return (await pb.send(path, { method: 'POST', body })) as PasswordResetResponse
}

/** Etapa 1: pede o código de 6 dígitos por e-mail. A resposta é sempre genérica. */
export const requestPasswordResetCode = (email: string) =>
  callResetRoute('/backend/v1/password-reset/request', { email: email.trim().toLowerCase() })

/** Etapa 2a: valida o código antes de deixar digitar a nova senha. */
export const verifyPasswordResetCode = (email: string, code: string) =>
  callResetRoute('/backend/v1/password-reset/verify', {
    email: email.trim().toLowerCase(),
    code: code.trim(),
  })

/** Etapa 2b: confirma o código e redefine a senha (uso único do código). */
export const confirmPasswordReset = (
  email: string,
  code: string,
  password: string,
  confirmPassword: string,
) =>
  callResetRoute('/backend/v1/password-reset/reset', {
    email: email.trim().toLowerCase(),
    code: code.trim(),
    password,
    confirm_password: confirmPassword,
  })
