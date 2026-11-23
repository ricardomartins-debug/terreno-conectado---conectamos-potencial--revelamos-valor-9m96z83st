import PocketBase, { LocalAuthStore, BaseAuthStore } from 'pocketbase'

/**
 * Persistência CONDICIONAL do auth store (regra do dono):
 * - Somente a conta do DONO (e-mail em VITE_OWNER_EMAIL, configurado no ambiente
 *   via set_env — NUNCA literal no código-fonte, regra pós-incidente v0.0.86)
 *   tem a sessão gravada no navegador (localStorage, via LocalAuthStore):
 *   abrir o app e já estar logado, sem digitar nada.
 * - TODOS os outros usuários usam BaseAuthStore em memória: ao fechar a aba
 *   a sessão acaba, e nada é gravado no navegador.
 *
 * Como o store é escolhido na criação do client (antes de saber quem logou),
 * a troca é feita em runtime pelo AuthContext:
 *  - login do dono  -> alterna para o store persistente (ownerStore)
 *  - login alheio   -> alterna para o store em memória e limpa qualquer
 *                      vestígio persistido (localStorage, sessionStorage).
 * A SENHA NUNCA passa pelo auth store — só token de sessão + e-mail do dono.
 */

const OWNER_EMAIL = (import.meta.env.VITE_OWNER_EMAIL || '').trim().toLowerCase()

/** Store em memória — nada é gravado no navegador. */
export const memoryAuthStore = new BaseAuthStore()

/** Store persistente (localStorage) — usado SOMENTE pelo dono. */
export const ownerAuthStore = new LocalAuthStore('tc_owner_session')

/** Store ativo no momento (persistente por padrão — restaurado abaixo). */
let activeStore: BaseAuthStore = ownerAuthStore

/** Indica se o e-mail informado é o da conta do dono (acesso mãe). */
export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!OWNER_EMAIL || !email) return false
  return email.trim().toLowerCase() === OWNER_EMAIL
}

/** Troca o auth store do client em runtime (chamado pelo AuthContext). */
export function setAuthStore(store: BaseAuthStore) {
  if (store === activeStore) return
  // Preserva a sessão carregada no novo store: o PocketBase client guarda o
  // store por referência, então basta substituir e disparar o onChange.
  const previous = activeStore
  const token = store.token
  const record = store.record
  activeStore = store
  pb.authStore = store
  previous.onChange((_, __) => {})
  pb.authStore.load()
  if (token) {
    // Repõe token/modelo no store recém-ativado (LocalAuthStore já carrega
    // do storage; BaseAuthStore em memória começa vazio).
    store.save(token, record)
  }
}

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL, activeStore)
pb.autoCancellation(false)

/** Limpa TODA persistência de sessão no navegador (chamado no logout). */
export function clearPersistedSession() {
  try {
    ownerAuthStore.clear()
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem('tc_owner_session')
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem('tc_owner_session')
  } catch {
    /* ignore */
  }
}

/** Garante que o store ativo corresponde à conta logada (dono = persistente). */
export function syncStoreForEmail(email: string) {
  if (isOwnerEmail(email)) {
    setAuthStore(ownerAuthStore)
  } else {
    setAuthStore(memoryAuthStore)
  }
}

export default pb
