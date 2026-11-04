/// <reference path="../pb_data/types.d.ts" />
// Migration 0013 — Renomeia a etapa "Landbank Parceiro" para "Negócio Fechado".
//
// Altera APENAS o campo `name` da etapa: cor, ordem, is_active e vínculos
// com os terrenos (stage_id) permanecem intactos.
//
// Idempotente: só renomeia registros que ainda têm o nome antigo; o `down`
// só reverte registros que têm o nome novo.

migrate(
  (app) => {
    const toRename = app.findRecordsByFilter('stages', "name = 'Landbank Parceiro'", '', 100, 0)
    for (const st of toRename) {
      st.set('name', 'Negócio Fechado')
      app.save(st)
    }
  },
  (app) => {
    const renamedBack = app.findRecordsByFilter('stages', "name = 'Negócio Fechado'", '', 100, 0)
    for (const st of renamedBack) {
      st.set('name', 'Landbank Parceiro')
      app.save(st)
    }
  },
)
