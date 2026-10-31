// pocketbase/hooks/partners.pb.js
// Hooks de suporte e sanitização para o Portal de Parceiros da Soma Imóveis

// 1. Endpoint para criar ou atualizar conta de usuário para um parceiro
routerAdd('POST', '/backend/v1/partner-portal/manage-user', (e) => {
  const auth = e.auth
  if (!auth) {
    return e.json(401, { message: 'Não autorizado' })
  }

  // Apenas usuários internos podem criar credenciais de parceiro
  const role = auth.getString('role')
  if (role === 'parceiro') {
    return e.json(403, { message: 'Acesso negado: apenas administradores podem gerenciar acessos' })
  }

  const data = e.requestInfo().body || {}
  const partnerId = data.partnerId
  const email = (data.email || '').trim().toLowerCase()
  const password = data.password
  const action = data.action || 'create' // 'create' | 'reset_password'

  if (!partnerId) {
    return e.json(400, { message: 'partnerId é obrigatório' })
  }

  let partnerRecord
  try {
    partnerRecord = e.app.findRecordById('partners', partnerId)
  } catch (_) {
    return e.json(404, { message: 'Parceiro não encontrado' })
  }

  const usersCol = e.app.findCollectionByNameOrId('_pb_users_auth_')

  if (action === 'create') {
    if (!email || !password) {
      return e.json(400, { message: 'E-mail e senha são obrigatórios' })
    }
    if (password.length < 8) {
      return e.json(400, { message: 'A senha deve ter no mínimo 8 caracteres' })
    }

    let existingUser
    try {
      existingUser = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (_) {
      existingUser = null
    }

    if (existingUser) {
      // Se o usuário já existe e não pertence a este parceiro
      if (existingUser.id !== partnerRecord.getString('user_id')) {
        return e.json(400, { message: 'Este e-mail já está em uso por outro usuário' })
      }
      // Se pertence a ele, atualiza a senha
      existingUser.setPassword(password)
      existingUser.set('name', partnerRecord.getString('name'))
      existingUser.set('role', 'parceiro')
      existingUser.set('partner_id', partnerRecord.id)
      existingUser.setVerified(true)
      e.app.save(existingUser)
    } else {
      // Criar novo usuário com role 'parceiro'
      const newUser = new Record(usersCol)
      newUser.setEmail(email)
      newUser.setPassword(password)
      newUser.setVerified(true)
      newUser.set('name', partnerRecord.getString('name'))
      newUser.set('role', 'parceiro')
      newUser.set('partner_id', partnerRecord.id)
      if (partnerRecord.getString('phone')) {
        newUser.set('phone', partnerRecord.getString('phone'))
      }
      e.app.save(newUser)
      existingUser = newUser
    }

    // Vincular parceiro ao usuário
    partnerRecord.set('user_id', existingUser.id)
    partnerRecord.set('login_email', email)
    partnerRecord.set('has_login', true)
    e.app.save(partnerRecord)

    return e.json(200, {
      success: true,
      userId: existingUser.id,
      email: email,
    })
  }

  if (action === 'reset_password') {
    if (!password || password.length < 8) {
      return e.json(400, { message: 'Nova senha deve ter no mínimo 8 caracteres' })
    }
    const userId = partnerRecord.getString('user_id')
    if (!userId) {
      return e.json(400, { message: 'Parceiro não possui usuário vinculado' })
    }
    const userRec = e.app.findRecordById('_pb_users_auth_', userId)
    userRec.setPassword(password)
    e.app.save(userRec)
    return e.json(200, { success: true, message: 'Senha atualizada com sucesso' })
  }

  return e.json(400, { message: 'Ação desconhecida' })
})

// 2. Sanitização de leitura de terrenos para parceiros (remover CPF/CNPJ e dados restritos)
onRecordEnrich('lands', (e) => {
  const auth = e.auth
  if (!auth) return

  // Se for usuário com role 'parceiro'
  if (auth.getString('role') === 'parceiro') {
    const record = e.record

    // Obter o parceiro correspondente
    let partnerRec = null
    try {
      partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
    } catch (_) {}

    if (!partnerRec) {
      // Se não há cadastro de parceiro vinculado, não tem acesso
      throw new ForbiddenError('Parceiro não configurado.')
    }

    // Checar se este terreno está liberado para o parceiro
    const allowedLandIds = JSON.parse(partnerRec.getString('allowed_land_ids') || '[]')
    const allowedStages = JSON.parse(partnerRec.getString('allowed_stages') || '[]')

    const landId = record.id
    const stageId = record.getString('stage_id')

    const isDirectlyAllowed = allowedLandIds.indexOf(landId) !== -1
    const isStageAllowed = stageId && allowedStages.indexOf(stageId) !== -1

    if (!isDirectlyAllowed && !isStageAllowed) {
      throw new ForbiddenError('Acesso a este terreno não liberado para seu perfil de parceiro.')
    }

    // Sanitizar dados de proprietários (remover document_id, valores bancários se houver)
    const rawOwners = record.getString('owners_data')
    if (rawOwners) {
      try {
        const parsed = JSON.parse(rawOwners)
        if (Array.isArray(parsed)) {
          const sanitized = parsed.map((o) => {
            const copy = Object.assign({}, o)
            delete copy.document_id // CPF/CNPJ NUNCA visível para parceiro
            return copy
          })
          record.set('owners_data', JSON.stringify(sanitized))
        }
      } catch (_) {}
    }
  }
})
