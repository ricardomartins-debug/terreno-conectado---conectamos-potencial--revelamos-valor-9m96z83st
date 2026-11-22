migrate(
  (app) => {
    // Remove credenciais em hardcode do código-fonte (segurança):
    // os usuários já existem no banco, e o seed de novas cópias passa a ler
    // a senha de uma variável de ambiente (SEED_USER_PASSWORD).
    // Sem a variável configurada, o seed NÃO cria usuário — nunca usa senha literal.
    const seedPassword = $os.getenv('SEED_USER_PASSWORD')
    if (!seedPassword) {
      console.log(
        'SEED_USER_PASSWORD não configurada — seed de usuários ignorado (sem senha em código)',
      )
      return
    }

    // 1. Usuário administrador inicial
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    try {
      app.findAuthRecordByEmail(
        '_pb_users_auth_',
        $os.getenv('SEED_ADMIN_EMAIL') || 'admin@example.com',
      )
    } catch (_) {
      const adminUser = new Record(usersCol)
      adminUser.setEmail($os.getenv('SEED_ADMIN_EMAIL') || 'admin@example.com')
      adminUser.setPassword(seedPassword)
      adminUser.setVerified(true)
      adminUser.set('name', 'Administrador')
      adminUser.set('role', 'admin')
      app.save(adminUser)
    }

    // 2. Usuário parceiro de exemplo (Habita Eng.), se o registro do parceiro existir
    const partnerEmail = $os.getenv('SEED_PARTNER_EMAIL') || 'parceiro@example.com'
    let partnerRec
    try {
      partnerRec = app.findFirstRecordByData(
        'partners',
        'name',
        'Habita Engenharia e Desenvolvimento',
      )
    } catch (_) {
      return
    }
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', partnerEmail)
    } catch (_) {
      const partnerUser = new Record(usersCol)
      partnerUser.setEmail(partnerEmail)
      partnerUser.setPassword(seedPassword)
      partnerUser.setVerified(true)
      partnerUser.set('name', 'Parceiro (Habita Eng.)')
      partnerUser.set('role', 'parceiro')
      partnerUser.set('partner_id', partnerRec.id)
      app.save(partnerUser)

      partnerRec.set('user_id', partnerUser.id)
      partnerRec.set('login_email', partnerEmail)
      partnerRec.set('has_login', true)
      app.save(partnerRec)
    }
  },
  (app) => {},
)
