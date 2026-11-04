/// <reference path="../pb_data/types.d.ts" />
// Migration 0011 — Simplifica o fim do funil: "Apresentação de Propostas" vira
// "Negociação" e a etapa "Negociação / Contrapropostas" é desativada.
//
// Segue o padrão da migration 0010 ("Estudo Aprofundado"): nada é apagado —
// a etapa desativada permanece no banco com is_active = false e pode ser
// reativada em Configurações > Etapas. O rename toca apenas o campo `name`
// da etapa (cor, ordem e vínculos de terrenos preservados).
//
// Idempotente: cada mudança só é aplicada se o estado ainda não for o desejado.

migrate(
  (app) => {
    // 1. Renomeia "Apresentação de Propostas" para "Negociação"
    const toRename = app.findRecordsByFilter(
      'stages',
      "name = 'Apresentação de Propostas'",
      '',
      100,
      0,
    )
    for (const st of toRename) {
      st.set('name', 'Negociação')
      app.save(st)
    }

    // 2. Desativa "Negociação / Contrapropostas" (somente se ainda ativa)
    const toDeactivate = app.findRecordsByFilter(
      'stages',
      "name = 'Negociação / Contrapropostas' && is_active = true",
      '',
      100,
      0,
    )
    for (const st of toDeactivate) {
      st.set('is_active', false)
      app.save(st)
    }
  },
  (app) => {
    // Reverte: reativa "Negociação / Contrapropostas" e restaura o nome antigo
    const reactivated = app.findRecordsByFilter(
      'stages',
      "name = 'Negociação / Contrapropostas'",
      '',
      100,
      0,
    )
    for (const st of reactivated) {
      st.set('is_active', true)
      app.save(st)
    }

    const renamedBack = app.findRecordsByFilter('stages', "name = 'Negociação'", '', 100, 0)
    for (const st of renamedBack) {
      st.set('name', 'Apresentação de Propostas')
      app.save(st)
    }
  },
)
