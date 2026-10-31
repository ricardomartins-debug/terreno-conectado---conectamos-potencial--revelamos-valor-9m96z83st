migrate(
  (app) => {
    // 1. users: parceiros só podem ler seu próprio usuário
    // e administradores/gestores podem gerenciar
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    users.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || id = @request.auth.id)"
    users.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || id = @request.auth.id)"
    app.save(users)

    // 2. land_documents:
    // listRule e viewRule: liberados se não for parceiro
    // createRule: não parceiro OU parceiro autorizado
    const docsCol = app.findCollectionByNameOrId('land_documents')
    docsCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    docsCol.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    docsCol.createRule = "@request.auth.id != ''"
    docsCol.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(docsCol)

    // 3. land_history:
    const histCol = app.findCollectionByNameOrId('land_history')
    histCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    histCol.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    histCol.createRule = "@request.auth.id != ''"
    app.save(histCol)

    // 4. land_proposals: parceiro NÃO visualiza propostas comerciais internas
    const propCol = app.findCollectionByNameOrId('land_proposals')
    propCol.listRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    propCol.viewRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    propCol.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    propCol.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    propCol.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(propCol)

    // 5. land_tasks: tarefas internas são restritas a equipe
    const taskCol = app.findCollectionByNameOrId('land_tasks')
    taskCol.listRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    taskCol.viewRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    taskCol.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    taskCol.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    taskCol.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(taskCol)

    // 6. settings_crm: somente membros internos
    const settCol = app.findCollectionByNameOrId('settings_crm')
    settCol.listRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settCol.viewRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settCol.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settCol.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settCol.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(settCol)
  },
  (app) => {},
)
