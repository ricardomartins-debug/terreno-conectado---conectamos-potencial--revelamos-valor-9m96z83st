migrate(
  (app) => {
    // Fase 3 — Inteligência de Mercado (Empreendimentos e Tabelas de Vendas)
    // Regras de acesso:
    // - Parceiros NÃO acessam a seção nem as coleções
    // - Visualizador (role = 'consulta') só visualiza (list/view), não pode criar/editar/excluir
    // - Usuários internos autenticados (admin, gestor, colaborador) têm CRUD completo
    const viewerRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    const writerRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"

    // 1. Coleção developments (Empreendimentos)
    const developmentsCol = new Collection({
      name: 'developments',
      type: 'base',
      listRule: viewerRule,
      viewRule: viewerRule,
      createRule: writerRule,
      updateRule: writerRule,
      deleteRule: writerRule,
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'builder', type: 'text' }, // Construtora / incorporadora
        { name: 'developer', type: 'text' }, // Incorporadora caso informada separada
        { name: 'city', type: 'text', required: true },
        { name: 'neighborhood', type: 'text' },
        { name: 'address', type: 'text' },
        { name: 'state', type: 'text' },
        { name: 'zip_code', type: 'text' },
        { name: 'lat', type: 'number' },
        { name: 'lng', type: 'number' },
        {
          name: 'stage',
          type: 'select',
          values: ['lancamento', 'em_obras', 'pronto', 'futuro_lancamento'],
          maxSelect: 1,
        },
        { name: 'launch_year', type: 'number' },
        { name: 'delivery_date', type: 'text' },
        { name: 'notes', type: 'text' },
        { name: 'website_url', type: 'text' },
        { name: 'created_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_developments_city ON developments (city)',
        'CREATE INDEX idx_developments_neighborhood ON developments (neighborhood)',
        'CREATE INDEX idx_developments_stage ON developments (stage)',
      ],
    })
    app.save(developmentsCol)

    const devId = developmentsCol.id

    // 2. Coleção development_sales_tables (Versões de Tabela de Vendas)
    // Cada registro representa uma versão com data e lista de unidades/produtos em JSON
    const salesTablesCol = new Collection({
      name: 'development_sales_tables',
      type: 'base',
      listRule: viewerRule,
      viewRule: viewerRule,
      createRule: writerRule,
      updateRule: writerRule,
      deleteRule: writerRule,
      fields: [
        {
          name: 'development_id',
          type: 'relation',
          collectionId: devId,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'version_name', type: 'text', required: true }, // ex.: "Tabela Março/2026", "Tabela de Lançamento"
        { name: 'reference_date', type: 'text', required: true }, // ISO date ou YYYY-MM-DD
        {
          name: 'source_type',
          type: 'select',
          values: ['manual', 'import_csv', 'import_excel'],
          maxSelect: 1,
        },
        { name: 'source_file_name', type: 'text' },
        { name: 'units_count', type: 'number', onlyInt: true },
        // Array de unidades estruturado:
        // [
        //   {
        //     id: string,
        //     category: string, // 'Minha Casa Minha Vida', 'SBPE', 'Médio Padrão', etc.
        //     typology: string, // '2 dorms / 45 m² / 1 vaga'
        //     private_area: number, // m²
        //     table_price: number, // R$ tabela
        //     promotional_price: number, // R$ promocional
        //     sold_price: number, // R$ vendido
        //     unit_identifier: string, // ex: "Apto 102 - Torre A"
        //     status: string, // 'disponivel', 'vendida', 'reservada'
        //     notes: string
        //   }
        // ]
        { name: 'units_data', type: 'json', required: true, maxSize: 8000000 },
        { name: 'notes', type: 'text' },
        { name: 'created_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_sales_tables_dev ON development_sales_tables (development_id)',
        'CREATE INDEX idx_sales_tables_date ON development_sales_tables (reference_date)',
      ],
    })
    app.save(salesTablesCol)
  },
  (app) => {
    try {
      const sales = app.findCollectionByNameOrId('development_sales_tables')
      if (sales) app.delete(sales)
    } catch (_) {}
    try {
      const devs = app.findCollectionByNameOrId('developments')
      if (devs) app.delete(devs)
    } catch (_) {}
  },
)
