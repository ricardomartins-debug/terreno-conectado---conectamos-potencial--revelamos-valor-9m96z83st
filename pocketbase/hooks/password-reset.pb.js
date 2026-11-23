// pocketbase/hooks/password-reset.pb.js
// Fluxo "Esqueci minha senha": código de 6 dígitos enviado por e-mail.
// Rotas públicas (sem auth): /backend/v1/password-reset/request,
// /verify e /reset. O código é gravado SEMPRE com hash SHA-256, com
// expiração (15 min) e consumo único — reutiliza two_factor_codes /
// two_factor_attempts da migration 0028 (purpose 'reset_password').
//
// O e-mail sai pela CONTA GMAIL DO DONO ($connectors.executeAsOwner,
// toolkit gmail habilitado como owner_toolkits) — nunca há usuário logado
// neste fluxo e nenhuma credencial vive no código: a conexão é gerenciada
// pela plataforma (Conectores).
//
// JSVM: sem funções top-level (callback roda em pool isolada) — toda a
// lógica e TODAS as constantes ficam inline em cada rota.

// ---------------------------------------------------------------------------
// Rota 1 — request: gera o código, grava o hash e envia por e-mail.
// Resposta GENÉRICA sempre (não revela se o e-mail existe).
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/password-reset/request', (e) => {
  const CODE_TTL_MINUTES = 15
  const RESEND_COOLDOWN_SECONDS = 60

  const genericOk = () =>
    e.json(200, {
      sent: true,
      message:
        'Se o e-mail estiver cadastrado, você receberá um código de verificação em instantes.',
    })
  const mailFail = () =>
    e.json(502, {
      sent: false,
      message: 'Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.',
    })

  const body = e.requestInfo().body || {}
  const email = String(body.email || '')
    .trim()
    .toLowerCase()

  // Resposta genérica para qualquer entrada (mesmo e-mail vazio/inválido):
  // o endpoint nunca confirma se um e-mail está ou não cadastrado.
  if (!email || email.indexOf('@') === -1 || email.length > 254) return genericOk()

  const nowMs = new Date().getTime()
  const sqlEscape = (s) => String(s).replace(/'/g, "''")

  // Rate limit por IDENTIDADE (chave = e-mail informado, exista ou não),
  // guardado em two_factor_attempts (user_id = chave, kind = code_request).
  const loadAttempt = (key, kind) => {
    try {
      return e.app.findFirstRecordByFilter(
        'two_factor_attempts',
        "user_id = '" + sqlEscape(key) + "' && kind = '" + kind + "'",
      )
    } catch (_) {
      return null
    }
  }

  const requestAttempt = loadAttempt(email, 'code_request')
  if (requestAttempt) {
    const blockedUntil = requestAttempt.getString('blocked_until')
    if (blockedUntil && new Date(blockedUntil).getTime() > nowMs) return genericOk()
  }

  let user = null
  try {
    user = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
  } catch (_) {
    user = null
  }

  // Cooldown do reenvio: 1 código por minuto por identidade.
  if (requestAttempt) {
    const last = requestAttempt.getString('last_attempt')
    if (last && new Date(last).getTime() > nowMs - RESEND_COOLDOWN_SECONDS * 1000) {
      return genericOk()
    }
  }

  const touchRequestAttempt = () => {
    try {
      if (requestAttempt) {
        requestAttempt.set('last_attempt', new Date().toISOString())
        e.app.save(requestAttempt)
      } else {
        const col = e.app.findCollectionByNameOrId('two_factor_attempts')
        const rec = new Record(col)
        rec.set('user_id', email)
        rec.set('kind', 'code_request')
        rec.set('failed_count', 0)
        rec.set('last_attempt', new Date().toISOString())
        e.app.save(rec)
      }
    } catch (_) {}
  }

  // Sem usuário real: apenas registra a tentativa (rate limit) e responde genérico.
  if (!user) {
    touchRequestAttempt()
    return genericOk()
  }

  // Conta desativada não recupera senha (mesma resposta genérica).
  if (user.getBool('is_active') === false) return genericOk()

  // Gera o código de 6 dígitos e grava SOMENTE o hash.
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const codeHash = $security.sha256(code + '|' + user.id)
  const expiresAt = new Date(nowMs + CODE_TTL_MINUTES * 60 * 1000).toISOString()

  // Consome códigos anteriores ainda não usados (um código vigente por vez).
  try {
    const olds = e.app.findRecordsByFilter(
      'two_factor_codes',
      "user_id = '" + user.id + "' && purpose = 'reset_password' && consumed = false",
      '-created',
      50,
      0,
    )
    for (let i = 0; i < olds.length; i++) {
      olds[i].set('consumed', true)
      e.app.save(olds[i])
    }
  } catch (_) {}

  try {
    const col = e.app.findCollectionByNameOrId('two_factor_codes')
    const rec = new Record(col)
    rec.set('user_id', user.id)
    rec.set('purpose', 'reset_password')
    rec.set('code_hash', codeHash)
    rec.set('method', 'email')
    rec.set('attempts', 0)
    rec.set('expires_at', expiresAt)
    rec.set('consumed', false)
    e.app.save(rec)
  } catch (err) {
    console.warn('password-reset: falha ao gravar código:', err.message || err)
    // Resposta segue genérica; o usuário pode tentar de novo após o cooldown.
    return genericOk()
  }

  touchRequestAttempt()

  // Envia o e-mail pela conta GMAIL DO DONO (Conectores, owner_toolkits).
  // Regra executeAsOwner: nenhum argumento pode vir do corpo da requisição
  // (senão este hook viraria um retransmissor aberto do Gmail do dono).
  // Destinatário = SEMPRE o e-mail canônico do registro, buscado no banco
  // pelo e-mail informado — o campo body nunca chega ao send.
  const userName = user.getString('name') || ''
  const canonicalEmail = user.email()
  const html =
    '<div style="font-family: Arial, Helvetica, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background-color: #F2EFE8; border-radius: 12px;">' +
    '<h2 style="color:#1C1C1C; margin: 0 0 8px 0;">Terreno Conectado</h2>' +
    '<p style="color:#1C1C1C; font-size: 15px;">' +
    (userName ? 'Olá, ' + userName + '.' : 'Olá.') +
    ' Recebemos um pedido de redefinição de senha para a sua conta.</p>' +
    '<p style="color:#1C1C1C; font-size: 15px;">Seu código de verificação é:</p>' +
    '<p style="font-size: 30px; font-weight: bold; letter-spacing: 8px; color:#B4552D; margin: 16px 0;">' +
    code +
    '</p>' +
    '<p style="color:#1C1C1C; font-size: 14px;">Este código expira em ' +
    CODE_TTL_MINUTES +
    ' minutos e só pode ser usado uma vez. Se você não solicitou este código, ignore este e-mail.</p>' +
    '</div>'

  try {
    const r = $connectors.executeAsOwner('GMAIL_SEND_EMAIL', {
      recipient_email: canonicalEmail,
      subject: 'Terreno Conectado — código de redefinição de senha',
      body: html,
      is_html: true,
    })
    if (!r.successful) {
      console.warn('password-reset: envio falhou (Gmail do dono):', r.error || '')
      return mailFail()
    }
  } catch (err) {
    console.warn('password-reset: erro no envio:', err.message || err)
    return mailFail()
  }

  return genericOk()
})

// ---------------------------------------------------------------------------
// Rota 2 — verify: valida o código (sem revelar o motivo da recusa).
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/password-reset/verify', (e) => {
  const MAX_VERIFY_ATTEMPTS = 5
  const BLOCK_MINUTES = 15

  const genericFail = () =>
    e.json(400, { valid: false, message: 'Código inválido ou expirado. Solicite um novo.' })
  const blockedFail = () =>
    e.json(429, {
      valid: false,
      message: 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.',
    })

  const body = e.requestInfo().body || {}
  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  const code = String(body.code || '').trim()

  if (!email || !code || !/^\d{6}$/.test(code)) return genericFail()

  let user = null
  try {
    user = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
  } catch (_) {
    return genericFail()
  }

  const nowMs = new Date().getTime()

  // Rate limit de tentativas (por e-mail informado, kind 'verify').
  let attempt = null
  try {
    attempt = e.app.findFirstRecordByFilter(
      'two_factor_attempts',
      "user_id = '" + email.replace(/'/g, "''") + "' && kind = 'verify'",
    )
  } catch (_) {
    attempt = null
  }

  if (attempt) {
    const blockedUntil = attempt.getString('blocked_until')
    if (blockedUntil && new Date(blockedUntil).getTime() > nowMs) return blockedFail()
  }

  // Procura o código vigente do usuário (não consumido e não expirado).
  let codeRec = null
  try {
    codeRec = e.app.findFirstRecordByFilter(
      'two_factor_codes',
      "user_id = '" +
        user.id +
        "' && purpose = 'reset_password' && consumed = false && expires_at > '" +
        new Date(nowMs).toISOString() +
        "'",
      '-created',
    )
  } catch (_) {
    codeRec = null
  }

  const fail = () => {
    try {
      if (!attempt) {
        const col = e.app.findCollectionByNameOrId('two_factor_attempts')
        attempt = new Record(col)
        attempt.set('user_id', email)
        attempt.set('kind', 'verify')
        attempt.set('failed_count', 0)
      }
      const count = attempt.getInt('failed_count') + 1
      attempt.set('failed_count', count)
      attempt.set('last_attempt', new Date().toISOString())
      if (count >= MAX_VERIFY_ATTEMPTS) {
        attempt.set('blocked_until', new Date(nowMs + BLOCK_MINUTES * 60 * 1000).toISOString())
        attempt.set('failed_count', 0)
      }
      e.app.save(attempt)
    } catch (err) {
      console.warn('password-reset: falha ao registrar tentativa:', err.message || err)
    }
    return genericFail()
  }

  if (!codeRec) return fail()

  const expected = $security.sha256(code + '|' + user.id)
  if (expected !== codeRec.getString('code_hash')) return fail()

  // Código correto: zera o contador de tentativas (não consome ainda —
  // o consumo acontece no reset, para o caso de o usuário recarregar a tela).
  try {
    if (attempt) {
      attempt.set('failed_count', 0)
      attempt.set('last_attempt', new Date().toISOString())
      e.app.save(attempt)
    }
  } catch (_) {}

  return e.json(200, { valid: true, message: 'Código confirmado. Defina a nova senha.' })
})

// ---------------------------------------------------------------------------
// Rota 3 — reset: valida o código de novo, consome e troca a senha.
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/password-reset/reset', (e) => {
  const MAX_VERIFY_ATTEMPTS = 5
  const BLOCK_MINUTES = 15

  const genericFail = () =>
    e.json(400, { valid: false, message: 'Código inválido ou expirado. Solicite um novo.' })
  const blockedFail = () =>
    e.json(429, {
      valid: false,
      message: 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.',
    })

  const body = e.requestInfo().body || {}
  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  const code = String(body.code || '').trim()
  const password = String(body.password || '')
  const confirmPassword = String(body.confirm_password || password)

  if (!email || !code || !/^\d{6}$/.test(code)) return genericFail()
  if (password.length < 8) {
    return e.json(400, { valid: false, message: 'A nova senha deve ter no mínimo 8 caracteres.' })
  }
  if (password !== confirmPassword) {
    return e.json(400, { valid: false, message: 'As senhas não conferem.' })
  }

  let user = null
  try {
    user = e.app.findAuthRecordByEmail('_pb_users_auth_', email)
  } catch (_) {
    return genericFail()
  }

  const nowMs = new Date().getTime()

  // Rate limit de tentativas de reset (mesma chave do verify).
  let attempt = null
  try {
    attempt = e.app.findFirstRecordByFilter(
      'two_factor_attempts',
      "user_id = '" + email.replace(/'/g, "''") + "' && kind = 'verify'",
    )
  } catch (_) {
    attempt = null
  }

  if (attempt) {
    const blockedUntil = attempt.getString('blocked_until')
    if (blockedUntil && new Date(blockedUntil).getTime() > nowMs) return blockedFail()
  }

  let codeRec = null
  try {
    codeRec = e.app.findFirstRecordByFilter(
      'two_factor_codes',
      "user_id = '" +
        user.id +
        "' && purpose = 'reset_password' && consumed = false && expires_at > '" +
        new Date(nowMs).toISOString() +
        "'",
      '-created',
    )
  } catch (_) {
    codeRec = null
  }

  const fail = () => {
    try {
      if (!attempt) {
        const col = e.app.findCollectionByNameOrId('two_factor_attempts')
        attempt = new Record(col)
        attempt.set('user_id', email)
        attempt.set('kind', 'verify')
        attempt.set('failed_count', 0)
      }
      const count = attempt.getInt('failed_count') + 1
      attempt.set('failed_count', count)
      attempt.set('last_attempt', new Date().toISOString())
      if (count >= MAX_VERIFY_ATTEMPTS) {
        attempt.set('blocked_until', new Date(nowMs + BLOCK_MINUTES * 60 * 1000).toISOString())
        attempt.set('failed_count', 0)
      }
      e.app.save(attempt)
    } catch (err) {
      console.warn('password-reset: falha ao registrar tentativa:', err.message || err)
    }
    return genericFail()
  }

  if (!codeRec) return fail()

  const expected = $security.sha256(code + '|' + user.id)
  if (expected !== codeRec.getString('code_hash')) return fail()

  // Consome o código (uso único) e troca a senha.
  try {
    codeRec.set('consumed', true)
    e.app.save(codeRec)
  } catch (_) {}

  try {
    user.setPassword(password)
    user.setVerified(true)
    e.app.save(user)
  } catch (err) {
    console.warn('password-reset: falha ao salvar nova senha:', err.message || err)
    return e.json(500, {
      valid: false,
      message: 'Não foi possível redefinir a senha agora. Tente novamente.',
    })
  }

  try {
    if (attempt) {
      attempt.set('failed_count', 0)
      attempt.set('last_attempt', new Date().toISOString())
      e.app.save(attempt)
    }
  } catch (_) {}

  return e.json(200, {
    valid: true,
    message: 'Senha redefinida com sucesso! Faça login com a nova senha.',
  })
})
