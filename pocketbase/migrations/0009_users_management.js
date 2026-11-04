/// <reference path="../pb_data/types.d.ts" />
// Migration 0009 — Gestão de Usuários da equipe (aba "Usuários", exclusiva do acesso mãe)
// 1. Novos campos no usuário: is_master (acesso mãe) e is_active (ativo/inativo —
//    desativação sem apagar o histórico).
// 2. Marca o primeiro Administrador criado na instalação como acesso mãe e garante
//    que todos os usuários existentes continuem ativos.
// 3. Bloqueia na API (listar/criar/editar/excluir usuários) qualquer caminho que não
//    seja o acesso mãe — a gestão acontece só pelos hooks /backend/v1/users-admin/*.
// 4. Endurece as regras de escrita do CRM para bloquear o perfil 'consulta'
//    (Visualizador) também no backend, sem alterar nada para parceiros do portal.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    if (!users.fields.getByName('is_master')) {
      users.fields.add(new Field({ name: 'is_master', type: 'bool' }))
    }
    if (!users.fields.getByName('is_active')) {
      users.fields.add(new Field({ name: 'is_active', type: 'bool' }))
    }

    // Usuários só são visíveis/manipuláveis pelo acesso mãe (ou pelo próprio usuário,
    // apenas leitura). Criação, edição e exclusão ficam 100% nos hooks restritos.
    users.listRule = '@request.auth.is_master = true || id = @request.auth.id'
    users.viewRule = '@request.auth.is_master = true || id = @request.auth.id'
    users.createRule = ''
    users.updateRule = ''
    users.deleteRule = ''
    app.save(users)

    // Garante que nenhum usuário existente seja bloqueado pela migração
    const all = app.findRecordsByFilter('_pb_users_auth_', 'id != ""', '', 1000, 0)
    for (const u of all) {
      u.set('is_active', true)
      app.save(u)
    }

    // Acesso mãe = primeiro Administrador criado na instalação
    const admins = app.findRecordsByFilter('_pb_users_auth_', "role = 'admin'", 'created', 1, 0)
    if (admins.length > 0) {
      const master = admins[0]
      master.set('is_master', true)
      app.save(master)
    }

    // ---- Endurecimento das regras de escrita (Visualizador = role 'consulta') ----
    // Parceiros do portal continuam exatamente como estão.

    const lands = app.findCollectionByNameOrId('lands')
    lands.createRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    lands.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    lands.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(lands)

    const docs = app.findCollectionByNameOrId('land_documents')
    docs.createRule = "@request.auth.id != '' && @request.auth.role != 'consulta'"
    docs.updateRule = "@request.auth.id != '' && @request.auth.role != 'consulta'"
    docs.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(docs)

    const history = app.findCollectionByNameOrId('land_history')
    history.createRule = "@request.auth.id != '' && @request.auth.role != 'consulta'"
    history.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    history.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(history)

    const proposals = app.findCollectionByNameOrId('land_proposals')
    proposals.createRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    proposals.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    proposals.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(proposals)

    const tasks = app.findCollectionByNameOrId('land_tasks')
    tasks.createRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    tasks.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    tasks.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(tasks)

    const stages = app.findCollectionByNameOrId('stages')
    stages.createRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    stages.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    stages.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(stages)

    const settings = app.findCollectionByNameOrId('settings_crm')
    settings.createRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    settings.updateRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    settings.deleteRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"
    app.save(settings)
  },
  (app) => {
    // Reversão: remove os campos e restaura as regras anteriores
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('is_master')) users.fields.removeByName('is_master')
    if (users.fields.getByName('is_active')) users.fields.removeByName('is_active')
    users.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || id = @request.auth.id)"
    users.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || id = @request.auth.id)"
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id'
    app.save(users)

    const lands = app.findCollectionByNameOrId('lands')
    lands.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    lands.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    lands.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(lands)

    const docs = app.findCollectionByNameOrId('land_documents')
    docs.createRule = "@request.auth.id != ''"
    docs.updateRule = "@request.auth.id != ''"
    docs.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(docs)

    const history = app.findCollectionByNameOrId('land_history')
    history.createRule = "@request.auth.id != ''"
    history.updateRule = "@request.auth.id != ''"
    history.deleteRule = "@request.auth.id != ''"
    app.save(history)

    const proposals = app.findCollectionByNameOrId('land_proposals')
    proposals.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    proposals.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    proposals.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(proposals)

    const tasks = app.findCollectionByNameOrId('land_tasks')
    tasks.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    tasks.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    tasks.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(tasks)

    const stages = app.findCollectionByNameOrId('stages')
    stages.createRule = "@request.auth.id != ''"
    stages.updateRule = "@request.auth.id != ''"
    stages.deleteRule = "@request.auth.id != ''"
    app.save(stages)

    const settings = app.findCollectionByNameOrId('settings_crm')
    settings.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settings.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    settings.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(settings)
  },
)
