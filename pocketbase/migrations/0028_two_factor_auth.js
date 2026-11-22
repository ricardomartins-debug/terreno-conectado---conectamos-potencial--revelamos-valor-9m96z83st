// 0028_two_factor_auth.js
// 2FA OBRIGATÓRIO para todos os usuários: campos no usuário + coleções de suporte.
// - users: secret TOTP (oculto), 2fa_enabled, 2fa_method, 2fa_setup_completed,
//          hash dos códigos de recuperação (JSON) e flag de uso de cada código.
// - two_factor_codes: códigos de e-mail com expiração (10 min, consumo único).
// - two_factor_tokens: token temporário pós-senha (15 min, consumo único).
// - two_factor_attempts: controle de tentativas (rate limit) por usuário+rota.
migrate(
  (app) => {
    // ---------- 1. Campos na coleção users ----------
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    const additions = [
      { name: 'totp_secret', type: 'text', hidden: true },
      { name: 'twofa_enabled', type: 'bool' },
      { name: 'twofa_method', type: 'select', values: ['totp', 'email'], maxSelect: 1 },
      { name: 'twofa_setup_completed', type: 'bool' },
      { name: 'twofa_recovery_hashes', type: 'json', maxSize: 2000000 },
    ]
    for (let i = 0; i < additions.length; i++) {
      const f = additions[i]
      if (!users.fields.getByName(f.name)) {
        if (f.type === 'text') users.fields.add(new TextField({ name: f.name, hidden: f.hidden }))
        else if (f.type === 'bool') users.fields.add(new BoolField({ name: f.name }))
        else if (f.type === 'select')
          users.fields.add(new SelectField({ name: f.name, values: f.values, maxSelect: 1 }))
        else if (f.type === 'json')
          users.fields.add(new JSONField({ name: f.name, maxSize: 2000000 }))
      }
    }
    app.save(users)

    // ---------- 2. Coleções de suporte ----------
    const superOnly = null // null = superusuário somente; escrita só via pb_hooks

    const codesCol = new Collection({
      name: 'two_factor_codes',
      type: 'base',
      listRule: superOnly,
      viewRule: superOnly,
      createRule: superOnly,
      updateRule: superOnly,
      deleteRule: superOnly,
      fields: [
        { name: 'user_id', type: 'text', required: true },
        {
          name: 'purpose',
          type: 'select',
          values: ['login', 'setup'],
          maxSelect: 1,
          required: true,
        },
        { name: 'code_hash', type: 'text', required: true },
        { name: 'method', type: 'select', values: ['email'], maxSelect: 1 },
        { name: 'attempts', type: 'number', onlyInt: true },
        { name: 'expires_at', type: 'date', required: true },
        { name: 'consumed', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_two_factor_codes_user ON two_factor_codes (user_id, purpose)',
        'CREATE INDEX idx_two_factor_codes_expires ON two_factor_codes (expires_at)',
      ],
    })
    app.save(codesCol)

    const tokensCol = new Collection({
      name: 'two_factor_tokens',
      type: 'base',
      listRule: superOnly,
      viewRule: superOnly,
      createRule: superOnly,
      updateRule: superOnly,
      deleteRule: superOnly,
      fields: [
        { name: 'user_id', type: 'text', required: true },
        { name: 'token_hash', type: 'text', required: true },
        { name: 'expires_at', type: 'date', required: true },
        { name: 'consumed', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_two_factor_tokens_hash ON two_factor_tokens (token_hash)',
        'CREATE INDEX idx_two_factor_tokens_user ON two_factor_tokens (user_id)',
      ],
    })
    app.save(tokensCol)

    const attemptsCol = new Collection({
      name: 'two_factor_attempts',
      type: 'base',
      listRule: superOnly,
      viewRule: superOnly,
      createRule: superOnly,
      updateRule: superOnly,
      deleteRule: superOnly,
      fields: [
        { name: 'user_id', type: 'text', required: true },
        { name: 'kind', type: 'select', values: ['login', 'verify', 'code_request'], maxSelect: 1 },
        { name: 'failed_count', type: 'number', onlyInt: true },
        { name: 'last_attempt', type: 'date' },
        { name: 'blocked_until', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_two_factor_attempts_user_kind ON two_factor_attempts (user_id, kind)',
      ],
    })
    app.save(attemptsCol)
  },
  (app) => {
    // down: remover coleções e campos adicionados
    try {
      app.delete(app.findCollectionByNameOrId('two_factor_codes'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('two_factor_tokens'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('two_factor_attempts'))
    } catch (_) {}
    try {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      for (const f of [
        'totp_secret',
        'twofa_enabled',
        'twofa_method',
        'twofa_setup_completed',
        'twofa_recovery_hashes',
      ]) {
        try {
          users.fields.removeByName(f)
        } catch (_) {}
      }
      app.save(users)
    } catch (_) {}
  },
)
