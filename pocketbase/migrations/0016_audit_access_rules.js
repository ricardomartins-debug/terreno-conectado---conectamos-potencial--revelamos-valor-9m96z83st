// 0016 — Auditoria de segurança: fechamento de regras de escrita
//
// Achado crítico: as migrations 0001/0004/0006 liberaram create/update/delete de
// várias coleções para QUALQUER usuário autenticado (ou apenas excluíram 'parceiro'),
// deixando o perfil 'consulta' (Visualizador) capaz de criar/editar/excluir dados
// — inclusive o updateRule de land_documents, que nunca foi restringido.
//
// Esta migration aplica a política correta em nível de API rule:
//   - 'consulta' NUNCA cria/edita/exclui nada (somente list/view);
//   - 'parceiro' continua sem escrever em dados internos (mantida a exceção de
//     criação em land_documents/land_history, que é controlada por permissão
//     granular no hook partners.pb.js);
//   - superusuário da plataforma nunca é afetado (regras só se aplicam a auth users).
migrate(
  (app) => {
    // Escrita apenas para equipe interna (admin, gestor, colaborador)
    const writerRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    // Escrita com parceiro autorizado via hook (documentos/histórico da carteira dele)
    const partnerWriterAllowed = "@request.auth.id != '' && @request.auth.role != 'consulta'"

    // 1. stages — qualquer autenticado podia criar/editar/excluir etapas
    const stages = app.findCollectionByNameOrId('stages')
    stages.createRule = writerRule
    stages.updateRule = writerRule
    stages.deleteRule = writerRule
    app.save(stages)

    // 2. lands — 'consulta' podia criar/editar/excluir terrenos
    const lands = app.findCollectionByNameOrId('lands')
    lands.createRule = writerRule
    lands.updateRule = writerRule
    lands.deleteRule = writerRule
    app.save(lands)

    // 3. land_documents — updateRule aberto para qualquer autenticado (crítico);
    //    create mantém parceiro (hook valida permissão granular 'attach')
    const docs = app.findCollectionByNameOrId('land_documents')
    docs.createRule = partnerWriterAllowed
    docs.updateRule = writerRule
    docs.deleteRule = writerRule
    app.save(docs)

    // 4. land_history — create aberto (parceiro comenta via hook); update/delete fechados
    const hist = app.findCollectionByNameOrId('land_history')
    hist.createRule = partnerWriterAllowed
    hist.updateRule = writerRule
    hist.deleteRule = writerRule
    app.save(hist)

    // 5. land_proposals — 'consulta' podia criar/editar/excluir propostas
    const prop = app.findCollectionByNameOrId('land_proposals')
    prop.createRule = writerRule
    prop.updateRule = writerRule
    prop.deleteRule = writerRule
    app.save(prop)

    // 6. land_tasks — mesmo fechamento
    const tasks = app.findCollectionByNameOrId('land_tasks')
    tasks.createRule = writerRule
    tasks.updateRule = writerRule
    tasks.deleteRule = writerRule
    app.save(tasks)

    // 7. settings_crm — 'consulta' podia alterar configurações do sistema
    const sett = app.findCollectionByNameOrId('settings_crm')
    sett.createRule = writerRule
    sett.updateRule = writerRule
    sett.deleteRule = writerRule
    app.save(sett)

    // 8. partners — gestão de parceiros só para equipe interna
    const partners = app.findCollectionByNameOrId('partners')
    partners.createRule = writerRule
    partners.updateRule = writerRule
    partners.deleteRule = writerRule
    app.save(partners)
  },
  (app) => {
    // Down: não restaura as regras frouxas (segurança intencionalmente one-way)
  },
)
