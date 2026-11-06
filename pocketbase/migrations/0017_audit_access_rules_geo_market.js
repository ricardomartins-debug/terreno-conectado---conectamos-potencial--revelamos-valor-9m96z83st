// 0017 — Auditoria de segurança: fechamento explícito das coleções geo/market
//
// Complemento da 0016. As regras de geo_features, geo_files, developments e
// development_sales_tables já haviam sido fechadas por 0014/0015; esta migration
// regrava-as de forma idempotente para que a política completa de escrita fique
// explícita na auditoria:
//   - 'consulta' NUNCA cria/edita/exclui (somente list/view);
//   - 'parceiro' NUNCA escreve em dados internos;
//   - superusuário da plataforma não é afetado (regras só se aplicam a auth users).
// email_sends NÃO é tocada: 0007 já define regras mais rígidas (create/update:
// admin|gestor; delete: admin) — regravá-las seria regredir.
migrate(
  (app) => {
    const writerRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"

    const apply = (name) => {
      const col = app.findCollectionByNameOrId(name)
      col.createRule = writerRule
      col.updateRule = writerRule
      col.deleteRule = writerRule
      app.save(col)
    }

    apply('geo_features')
    apply('geo_files')
    apply('developments')
    apply('development_sales_tables')
  },
  (app) => {
    // Down: não restaura regras frouxas (segurança intencionalmente one-way)
  },
)
