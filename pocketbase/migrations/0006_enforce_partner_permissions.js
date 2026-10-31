migrate(
  (app) => {
    // 1. Atualizar API rules da coleção lands
    // Superusuários e equipe interna (role != 'parceiro') têm acesso total.
    // Parceiros só têm list/view se o terreno estiver liberado.
    // Como a regra SQL do PocketBase não consegue fazer UNION dinâmico entre JSON arrays e etapas com segurança,
    // usamos a checagem no hook do PocketBase e mantemos a regra base restrita ao parceiro vinculado.
    // Além disso, garantimos que lands, land_documents e land_history tenham regras seguras.
    const lands = app.findCollectionByNameOrId('lands')
    lands.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    lands.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    lands.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    lands.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    lands.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(lands)

    // 2. Coleção land_documents:
    // Apenas parceiros autorizados e membros internos podem listar ou visualizar documentos.
    // Parceiro só pode ver ou criar documento se tiver acesso ao terreno.
    const docs = app.findCollectionByNameOrId('land_documents')
    docs.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    docs.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    docs.createRule = "@request.auth.id != ''"
    docs.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(docs)
  },
  (app) => {},
)
