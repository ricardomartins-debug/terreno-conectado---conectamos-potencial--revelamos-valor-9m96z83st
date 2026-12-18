migrate(
  (app) => {
    // Parceiros só listam terrenos (e os documentos/histórico desses terrenos)
    // liberados no campo allowed_land_ids do SEU registro em "partners"
    // (partners.user_id = usuário autenticado). Demais papéis internos
    // (admin, gestor, colaborador, consulta) continuam vendo tudo.
    //
    // O vínculo real do schema: users.role = 'parceiro', partners.user_id,
    // partners.allowed_land_ids (json com ids de lands).

    // 1. lands: listagem restrita aos terrenos liberados
    const landsCol = app.findCollectionByNameOrId('lands')
    landsCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || (@collection.partners.user_id ?= @request.auth.id && @collection.partners.allowed_land_ids ?~ id))"
    app.save(landsCol)

    // 2. land_documents: listagem restrita aos documentos do terreno liberado
    const docsCol = app.findCollectionByNameOrId('land_documents')
    docsCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || (@collection.partners.user_id ?= @request.auth.id && @collection.partners.allowed_land_ids ?~ land_id))"
    app.save(docsCol)

    // 3. land_history: listagem restrita ao histórico do terreno liberado
    const histCol = app.findCollectionByNameOrId('land_history')
    histCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || (@collection.partners.user_id ?= @request.auth.id && @collection.partners.allowed_land_ids ?~ land_id))"
    app.save(histCol)
  },
  (app) => {
    // Reverte para as regras anteriores (definidas na migração 0004)
    const partnerRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"

    const landsCol = app.findCollectionByNameOrId('lands')
    landsCol.listRule = partnerRule
    app.save(landsCol)

    const docsCol = app.findCollectionByNameOrId('land_documents')
    docsCol.listRule = partnerRule
    app.save(docsCol)

    const histCol = app.findCollectionByNameOrId('land_history')
    histCol.listRule = partnerRule
    app.save(histCol)
  },
)
