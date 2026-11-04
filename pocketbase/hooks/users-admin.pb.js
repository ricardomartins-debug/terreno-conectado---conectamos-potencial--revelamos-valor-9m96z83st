// pocketbase/hooks/users-admin.pb.js
// Gestão de usuários da equipe — SOMENTE o acesso mãe (is_master = true) pode usar.
//
// REGRA CRÍTICA DE SUPERUSUÁRIO: o superusuário da própria plataforma é o login usado
// pelo sistema de deploy/migrações da Skip Cloud. NENHUMA checagem aqui pode recusar
// um pedido dele — em rotas (routerAdd) o superusuário simplesmente PASSA da guarda e
// executa o corpo da rota (não se usa e.next() aqui, pois não há handler seguinte);
// em hooks de autenticação o fluxo segue com e.next(). Sem isso o deploy do próprio
// hook é revertido e o backend fica inacessível.
//
// ATENÇÃO DE ESCOPO: o JSVM do PocketBase executa callbacks em pools isoladas —
// TODA a lógica fica inline dentro de cada callback (sem funções top-level).

// Lista os usuários da equipe (sem dados sensíveis além do e-mail de login)
routerAdd('GET', '/backend/v1/users-admin/list', (e) => {
  // Superusuário da plataforma (deploy/migrações): sempre liberado
  if (e.hasSuperuserAuth()) {
    const records = e.app.findRecordsByFilter('_pb_users_auth_', 'id != ""', '-created', 500, 0)
    const items = []
    for (const r of records) {
      items.push({
        id: r.id,
        name: r.getString('name'),
        email: r.getString('email'),
        role: r.getString('role'),
        is_active: r.getBool('is_active'),
        is_master: r.getBool('is_master'),
        created: r.getString('created'),
      })
    }
    return e.json(200, { items })
  }

  const auth = e.auth
  if (!auth || !auth.getBool('is_master')) {
    return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
  }

  const records = e.app.findRecordsByFilter('_pb_users_auth_', 'id != ""', '-created', 500, 0)
  const items = []
  for (const r of records) {
    items.push({
      id: r.id,
      name: r.getString('name'),
      email: r.getString('email'),
      role: r.getString('role'),
      is_active: r.getBool('is_active'),
      is_master: r.getBool('is_master'),
      created: r.getString('created'),
    })
  }
  return e.json(200, { items })
})

// Cria um novo usuário da equipe com a senha DEFINIDA pelo acesso mãe
routerAdd('POST', '/backend/v1/users-admin/create', (e) => {
  // Superusuário da plataforma (deploy/migrações): sempre liberado
  if (!e.hasSuperuserAuth()) {
    const auth = e.auth
    if (!auth || !auth.getBool('is_master')) {
      return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
    }
  }

  const data = e.requestInfo().body || {}
  const name = String(data.name || '').trim()
  const email = String(data.email || '')
    .trim()
    .toLowerCase()
  const password = String(data.password || '')
  const level = String(data.level || 'visualizador') // 'administrador' | 'visualizador'

  if (!name || !email || !password) {
    return e.json(400, { message: 'Nome, e-mail e senha são obrigatórios.' })
  }
  if (password.length < 8) {
    return e.json(400, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  }
  if (email.indexOf('@') === -1 || email.indexOf('.') === -1) {
    return e.json(400, { message: 'Informe um e-mail válido.' })
  }

  let existing = null
  try {
    existing = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
  } catch (_) {
    existing = null
  }
  if (existing) {
    return e.json(400, { message: 'Este e-mail já está em uso por outro usuário.' })
  }

  const col = e.app.findCollectionByNameOrId('_pb_users_auth_')
  const rec = new Record(col)
  rec.setEmail(email)
  rec.setPassword(password)
  rec.setVerified(true)
  rec.set('name', name)
  rec.set('role', level === 'administrador' ? 'admin' : 'consulta')
  rec.set('is_active', true)
  e.app.save(rec)

  return e.json(200, { success: true, id: rec.id })
})

// Edita nome, e-mail, senha (reset de acesso) e nível de um usuário
routerAdd('POST', '/backend/v1/users-admin/update', (e) => {
  // Superusuário da plataforma (deploy/migrações): sempre liberado
  if (!e.hasSuperuserAuth()) {
    const auth = e.auth
    if (!auth || !auth.getBool('is_master')) {
      return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
    }
  }

  const data = e.requestInfo().body || {}
  const id = String(data.id || '')
  if (!id) {
    return e.json(400, { message: 'id é obrigatório.' })
  }

  let rec = null
  try {
    rec = e.app.findRecordById('_pb_users_auth_', id)
  } catch (_) {
    return e.json(404, { message: 'Usuário não encontrado.' })
  }

  // O acesso mãe não pode ser editado/rebaixado por esta tela
  if (rec.getBool('is_master')) {
    return e.json(400, { message: 'O acesso mãe não pode ser alterado ou rebaixado.' })
  }

  const name = String(data.name || '').trim()
  const email = String(data.email || '')
    .trim()
    .toLowerCase()
  const password = String(data.password || '')
  const level = data.level ? String(data.level) : ''

  if (name) {
    rec.set('name', name)
  }
  if (email) {
    if (email.indexOf('@') === -1 || email.indexOf('.') === -1) {
      return e.json(400, { message: 'Informe um e-mail válido.' })
    }
    if (email !== rec.getString('email')) {
      let existing = null
      try {
        existing = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
      } catch (_) {
        existing = null
      }
      if (existing && existing.id !== rec.id) {
        return e.json(400, { message: 'Este e-mail já está em uso por outro usuário.' })
      }
      rec.setEmail(email)
    }
  }
  if (password) {
    if (password.length < 8) {
      return e.json(400, { message: 'A nova senha deve ter no mínimo 8 caracteres.' })
    }
    rec.setPassword(password)
  }
  if (level === 'administrador' || level === 'visualizador') {
    rec.set('role', level === 'administrador' ? 'admin' : 'consulta')
  }

  e.app.save(rec)
  return e.json(200, { success: true })
})

// Ativa / desativa um usuário (sem apagar o histórico dele)
routerAdd('POST', '/backend/v1/users-admin/set-active', (e) => {
  // Superusuário da plataforma (deploy/migrações): sempre liberado
  if (!e.hasSuperuserAuth()) {
    const auth = e.auth
    if (!auth || !auth.getBool('is_master')) {
      return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
    }
  }

  const data = e.requestInfo().body || {}
  const id = String(data.id || '')
  if (!id) {
    return e.json(400, { message: 'id é obrigatório.' })
  }

  let rec = null
  try {
    rec = e.app.findRecordById('_pb_users_auth_', id)
  } catch (_) {
    return e.json(404, { message: 'Usuário não encontrado.' })
  }

  // O acesso mãe não pode ser desativado
  if (rec.getBool('is_master')) {
    return e.json(400, { message: 'O acesso mãe não pode ser desativado.' })
  }

  rec.set('is_active', data.is_active === true)
  e.app.save(rec)
  return e.json(200, { success: true, is_active: rec.getBool('is_active') })
})

// Bloqueia o login de usuários da equipe desativados.
// - Vinculado à coleção 'users': não intercepta o login do superusuário da plataforma
//   (coleção _superusers), que é o login usado pelo deploy/migrações.
// - Por segurança, superuser autenticado sempre segue (e.next()), nunca é recusado.
onRecordAuthRequest((e) => {
  if (e.hasSuperuserAuth()) {
    return e.next()
  }

  const rec = e.record
  if (rec && rec.collection().name === 'users' && rec.getBool('is_active') === false) {
    throw new BadRequestError(
      'Este usuário está desativado. Procure o administrador principal (acesso mãe).',
    )
  }

  return e.next()
}, 'users')
