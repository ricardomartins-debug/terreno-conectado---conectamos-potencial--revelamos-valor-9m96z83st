// 0029_password_reset_flow.js
// Fluxo "Esqueci minha senha" com código de 6 dígitos por e-mail.
// REUTILIZA a infraestrutura da 0028 (two_factor_codes / two_factor_attempts),
// apenas ampliando o enum `purpose` de two_factor_codes para aceitar
// 'reset_password' (uso único, expiração de 15 min, hash do código no banco).
// Nenhuma coleção nova: mesmo layout de tentativas/limites da 2FA.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('two_factor_codes')
    const purpose = col.fields.getByName('purpose')
    if (purpose && purpose.values.indexOf('reset_password') === -1) {
      purpose.values.push('reset_password')
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('two_factor_codes')
    const purpose = col.fields.getByName('purpose')
    if (purpose) {
      const idx = purpose.values.indexOf('reset_password')
      if (idx !== -1) purpose.values.splice(idx, 1)
      app.save(col)
    }
  },
)
