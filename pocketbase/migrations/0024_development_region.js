// Migration 0024 — campo "region" (região da cidade) em developments.
// Usado pelo seletor Região (Norte/Sul/Leste/Oeste/Centro) do importador de
// planilhas de vendas e do cadastro/edição de empreendimentos. Base futura
// para médias de valor por região — aqui apenas armazena.
// Idempotente: só cria o campo se ele ainda não existir na coleção.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('developments')
    if (!collection.fields.getByName('region')) {
      collection.fields.add(
        new Field({
          name: 'region',
          type: 'select',
          required: false,
          maxSelect: 1,
          values: ['Norte', 'Sul', 'Leste', 'Oeste', 'Centro'],
        }),
      )
      app.save(collection)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('developments')
    if (collection.fields.getByName('region')) {
      collection.fields.removeByName('region')
      app.save(collection)
    }
  },
)
