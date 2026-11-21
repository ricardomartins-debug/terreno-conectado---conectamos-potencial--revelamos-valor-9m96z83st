// 0026 — Exclusão de usuários (Configurações › Usuários): auditoria de exclusão
// sem depender de coleções com relação a users. Cria a coleção 'users_admin_audit'
// (texto puro: nome, e-mail e id de quem agiu/foi excluído), para preservar o
// histórico mesmo quando o usuário excluído deixa de existir.
// Idempotente: só cria se a coleção ainda não existir.
migrate(
  (app) => {
    let exists = true
    try {
      app.findCollectionByNameOrId('users_admin_audit')
    } catch (_) {
      exists = false
    }
    if (exists) return

    const col = new Collection({
      name: 'users_admin_audit',
      type: 'base',
      // Somente superusuário e acesso mãe leem; ninguém escreve via API (só hooks)
      listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'action_type', type: 'text', required: true },
        { name: 'target_user_id', type: 'text' },
        { name: 'target_user_name', type: 'text' },
        { name: 'target_user_email', type: 'text' },
        { name: 'target_user_role', type: 'text' },
        { name: 'partner_unlinked', type: 'bool' },
        { name: 'partner_id', type: 'text' },
        { name: 'actor_user_id', type: 'text' },
        { name: 'actor_user_name', type: 'text' },
        { name: 'actor_user_email', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_users_admin_audit_created ON users_admin_audit (created DESC)'],
    })
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('users_admin_audit')
      app.delete(col)
    } catch (_) {}
  },
)
