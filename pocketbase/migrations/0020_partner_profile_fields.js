/// <reference path="../pb_data/types.d.ts" />
// Adiciona à coleção partners os campos de "Perfil do Parceiro":
// - interest_areas: tamanhos de área de interesse (lista)
// - segments: tipo de empreendimento (lista)
// - products: categorias de produto do CRM (lista)
// - operating_regions: praças de atuação (cidades + estado, lista de strings "Cidade/UF")
migrate(
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')
    const fields = [
      { name: 'interest_areas', type: 'json' },
      { name: 'segments', type: 'json' },
      { name: 'products', type: 'json' },
      { name: 'operating_regions', type: 'json' },
    ]
    fields.forEach((f) => {
      if (!partners.fields.getByName(f.name)) {
        partners.fields.add(new JSONField({ name: f.name }))
      }
    })
    app.save(partners)
  },
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')
    ;['interest_areas', 'segments', 'products', 'operating_regions'].forEach((n) => {
      if (partners.fields.getByName(n)) partners.fields.removeByName(n)
    })
    app.save(partners)
  },
)
