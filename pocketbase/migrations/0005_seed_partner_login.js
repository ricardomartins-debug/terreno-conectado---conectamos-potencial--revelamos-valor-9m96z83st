migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const partnersCol = app.findCollectionByNameOrId('partners')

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

    const partnerEmail = 'paulo@habitaeng.com.br'
    let partnerUser
    try {
      partnerUser = app.findAuthRecordByEmail('_pb_users_auth_', partnerEmail)
    } catch (_) {
      partnerUser = new Record(usersCol)
      partnerUser.setEmail(partnerEmail)
      partnerUser.setPassword('Skip@Pass')
      partnerUser.setVerified(true)
      partnerUser.set('name', 'Eng. Paulo Roberto (Habita Eng.)')
      partnerUser.set('role', 'parceiro')
      partnerUser.set('phone', '(19) 98111-2233')
      partnerUser.set('partner_id', partnerRec.id)
      app.save(partnerUser)
    }

    // Atualizar registro do parceiro com o ID do usuário criado
    partnerRec.set('user_id', partnerUser.id)
    partnerRec.set('login_email', partnerEmail)
    partnerRec.set('has_login', true)
    app.save(partnerRec)
  },
  (app) => {},
)
