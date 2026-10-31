// pocketbase/hooks/partners.pb.js
// Hooks de suporte, sanitização e segurança estrita de carteira para parceiros da Soma Imóveis
// OBSERVAÇÃO CRÍTICA DE ESCOPO: Todas as funções auxiliares devem ficar inline dentro dos callbacks,
// pois o JSVM do PocketBase executa callbacks em pools isoladas onde variáveis e funções top-level não persistem.

// 1. Endpoint para gerenciar credenciais de usuário para um parceiro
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
      if (existingUser.id !== partnerRecord.getString('user_id')) {
        return e.json(400, { message: 'Este e-mail já está em uso por outro usuário' })
      }
      existingUser.setPassword(password)
      existingUser.set('name', partnerRecord.getString('name'))
      existingUser.set('role', 'parceiro')
      existingUser.set('partner_id', partnerRecord.id)
      existingUser.setVerified(true)
      e.app.save(existingUser)
    } else {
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

// 2. Interceptar listagem de terrenos para parceiros no nível do Request
// Força o filtro da query a limitar estritamente aos IDs liberados
onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    e.rowFilter = 'id = "__none__"'
    return e.next()
  }

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  const effectiveSet = {}
  for (let i = 0; i < allowedLandIds.length; i++) {
    const id = allowedLandIds[i]
    if (id) effectiveSet[id] = true
  }

  if (allowedStages.length > 0) {
    try {
      const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
      const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
      for (let j = 0; j < stageLands.length; j++) {
        effectiveSet[stageLands[j].id] = true
      }
    } catch (_) {}
  }

  const allowedIds = Object.keys(effectiveSet)
  if (allowedIds.length === 0) {
    e.rowFilter = 'id = "__none__"'
    return e.next()
  }

  const idCondition = allowedIds.map((id) => `id = "${id}"`).join(' || ')
  if (e.rowFilter && e.rowFilter.trim() !== '') {
    e.rowFilter = `(${e.rowFilter}) && (${idCondition})`
  } else {
    e.rowFilter = `(${idCondition})`
  }

  return e.next()
}, 'lands')

// 3. Interceptar visualização direta de um terreno (GET /api/collections/lands/records/:id)
onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    throw new ForbiddenError('Acesso a este terreno não liberado para seu perfil de parceiro.')
  }

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  const landId = e.record.id
  const stageId = e.record.getString('stage_id')

  const isIndividuallyAllowed = allowedLandIds.indexOf(landId) !== -1
  const isStageAllowed = stageId && allowedStages.indexOf(stageId) !== -1

  if (!isIndividuallyAllowed && !isStageAllowed) {
    throw new ForbiddenError('Acesso a este terreno não liberado para seu perfil de parceiro.')
  }

  return e.next()
}, 'lands')

// 4. Interceptar listagem de documentos de terrenos (GET /api/collections/land_documents/records)
onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    e.rowFilter = 'id = "__none__"'
    return e.next()
  }

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  const effectiveSet = {}
  for (let i = 0; i < allowedLandIds.length; i++) {
    const id = allowedLandIds[i]
    if (id) effectiveSet[id] = true
  }

  if (allowedStages.length > 0) {
    try {
      const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
      const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
      for (let j = 0; j < stageLands.length; j++) {
        effectiveSet[stageLands[j].id] = true
      }
    } catch (_) {}
  }

  const allowedIds = Object.keys(effectiveSet)
  if (allowedIds.length === 0) {
    e.rowFilter = 'id = "__none__"'
    return e.next()
  }

  const landCondition = allowedIds.map((id) => `land_id = "${id}"`).join(' || ')
  if (e.rowFilter && e.rowFilter.trim() !== '') {
    e.rowFilter = `(${e.rowFilter}) && (${landCondition})`
  } else {
    e.rowFilter = `(${landCondition})`
  }

  return e.next()
}, 'land_documents')

// 5. Interceptar visualização direta de documento
onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    throw new ForbiddenError('Acesso a documento de terreno não liberado.')
  }

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  const docLandId = e.record.getString('land_id')
  let isAllowed = allowedLandIds.indexOf(docLandId) !== -1

  if (!isAllowed && allowedStages.length > 0 && docLandId) {
    try {
      const land = e.app.findRecordById('lands', docLandId)
      if (allowedStages.indexOf(land.getString('stage_id')) !== -1) {
        isAllowed = true
      }
    } catch (_) {}
  }

  if (!isAllowed) {
    throw new ForbiddenError('Acesso a documento de terreno não liberado.')
  }

  return e.next()
}, 'land_documents')

// 6. Interceptar criação de documento por parceiro (só pode anexar se o terreno estiver liberado e tiver permissão de attach)
onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    throw new ForbiddenError('Parceiro inativo ou não configurado.')
  }

  const body = e.requestInfo().body || {}
  const landId = body.land_id || e.record.getString('land_id')

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  let isAllowed = allowedLandIds.indexOf(landId) !== -1
  if (!isAllowed && allowedStages.length > 0 && landId) {
    try {
      const land = e.app.findRecordById('lands', landId)
      if (allowedStages.indexOf(land.getString('stage_id')) !== -1) {
        isAllowed = true
      }
    } catch (_) {}
  }

  if (!landId || !isAllowed) {
    throw new ForbiddenError('Você não tem permissão para anexar arquivos neste terreno.')
  }

  // Verificar nível de permissão (deve ser 'attach' no terreno ou no default)
  let landPerms = {}
  try {
    const raw = partnerRec.getString('land_permissions')
    if (raw) landPerms = JSON.parse(raw) || {}
  } catch (_) {}

  const perm = landPerms[landId] || partnerRec.getString('default_permission') || 'view'
  if (perm !== 'attach') {
    throw new ForbiddenError(
      'Seu perfil de parceiro não tem permissão para anexar arquivos nesta área (somente consulta ou comentário).',
    )
  }

  return e.next()
}, 'land_documents')

// 7. Interceptar criação de comentário/histórico por parceiro (só pode comentar se o terreno estiver liberado e tiver perm de comment ou attach)
onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro') {
    return e.next()
  }

  let partnerRec = null
  try {
    partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
  } catch (_) {
    partnerRec = null
  }

  if (!partnerRec || !partnerRec.getBool('is_active')) {
    throw new ForbiddenError('Parceiro inativo ou não configurado.')
  }

  const body = e.requestInfo().body || {}
  const landId = body.land_id || e.record.getString('land_id')

  let allowedLandIds = []
  let allowedStages = []
  try {
    const rawLands = partnerRec.getString('allowed_land_ids')
    if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
  } catch (_) {}
  try {
    const rawStages = partnerRec.getString('allowed_stages')
    if (rawStages) allowedStages = JSON.parse(rawStages) || []
  } catch (_) {}

  let isAllowed = allowedLandIds.indexOf(landId) !== -1
  if (!isAllowed && allowedStages.length > 0 && landId) {
    try {
      const land = e.app.findRecordById('lands', landId)
      if (allowedStages.indexOf(land.getString('stage_id')) !== -1) {
        isAllowed = true
      }
    } catch (_) {}
  }

  if (!landId || !isAllowed) {
    throw new ForbiddenError('Você não tem permissão para comentar neste terreno.')
  }

  let landPerms = {}
  try {
    const raw = partnerRec.getString('land_permissions')
    if (raw) landPerms = JSON.parse(raw) || {}
  } catch (_) {}

  const perm = landPerms[landId] || partnerRec.getString('default_permission') || 'view'
  if (perm === 'view') {
    throw new ForbiddenError('Seu perfil possui permissão somente de consulta nesta área.')
  }

  return e.next()
}, 'land_history')

// 8. Sanitização de leitura de terrenos para parceiros (remover CPF/CNPJ de proprietários)
onRecordEnrich((e) => {
  const auth = e.requestInfo ? e.requestInfo.auth : e.auth
  if (!auth) return

  if (auth.getString('role') === 'parceiro') {
    const record = e.record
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
}, 'lands')
