/// <reference path="../pb_data/types.d.ts" />
// Migration 0010 — Retira o painel/etapa "Estudo Aprofundado" da interface do CRM.
//
// No app, "Estudo Aprofundado" é uma etapa do funil (coleção "stages"): ela aparece
// como coluna no Kanban, opção nos filtros de etapa (Painel e Tabela), no gráfico do
// Dashboard, na seleção de etapa da ficha de cadastro e no badge da ficha de detalhes.
// Este migration apenas DESATIVA a etapa (is_active = false) — o frontend lista
// somente etapas ativas, então ela desaparece de toda a interface. Nada é apagado:
// o registro da etapa, os terrenos nela posicionados e os histórico/relações que a
// referenciam continuam intactos no banco (e a etapa pode ser reativada em
// Configurações > Etapas, que lista todas).

migrate(
  (app) => {
    const targets = app.findRecordsByFilter(
      'stages',
      "name = 'Estudo Aprofundado' && is_active = true",
      '',
      100,
      0,
    )
    for (const st of targets) {
      st.set('is_active', false)
      app.save(st)
    }
  },
  (app) => {
    const targets = app.findRecordsByFilter('stages', "name = 'Estudo Aprofundado'", '', 100, 0)
    for (const st of targets) {
      st.set('is_active', true)
      app.save(st)
    }
  },
)
