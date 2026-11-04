/// <reference path="../pb_data/types.d.ts" />
// Migration 0012 — Renomeia a etapa "Jurídico (Minuta para Análise)" para
// "Contrato (Minuta para Análise)".
//
// Altera APENAS o campo `name` da etapa: cor, ordem, is_active e vínculos
// com os terrenos permanecem intactos.
//
// Idempotente: só renomeia registros que ainda têm o nome antigo; o `down`
// só reverte registros que têm o nome novo.

migrate(
  (app) => {
    const toRename = app.findRecordsByFilter(
      'stages',
      "name = 'Jurídico (Minuta para Análise)'",
      '',
      100,
      0,
    )
    for (const st of toRename) {
      st.set('name', 'Contrato (Minuta para Análise)')
      app.save(st)
    }
  },
  (app) => {
    const renamedBack = app.findRecordsByFilter(
      'stages',
      "name = 'Contrato (Minuta para Análise)'",
      '',
      100,
      0,
    )
    for (const st of renamedBack) {
      st.set('name', 'Jurídico (Minuta para Análise)')
      app.save(st)
    }
  },
)
