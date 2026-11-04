migrate(
  (app) => {
    // Fase 1 — Mapa de Terrenos
    // 1. Campo de origem do cadastro no terreno existente (sem duplicar estrutura)
    const lands = app.findCollectionByNameOrId('lands')
    if (!lands.fields.getByName('cadastro_origem')) {
      lands.fields.add(new TextField({ name: 'cadastro_origem' }))
    }
    if (!lands.fields.getByName('map_lat')) {
      lands.fields.add(new NumberField({ name: 'map_lat' }))
    }
    if (!lands.fields.getByName('map_lng')) {
      lands.fields.add(new NumberField({ name: 'map_lng' }))
    }
    app.save(lands)

    const landsId = app.findCollectionByNameOrId('lands').id

    // Regras de acesso:
    // - Leitura: qualquer usuário autenticado (o hook partners.pb.js filtra o
    //   parceiro para ver apenas geometrias/arquivos da própria carteira).
    // - Escrita: apenas equipe interna que edita (admin/gestor/colaborador) —
    //   o "Visualizador" (consulta) e o parceiro não desenham, importam nem salvam.
    const viewerRule = "@request.auth.id != ''"
    const writerRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"

    // 2. Coleção de geometrias desenhadas / delimitadas (GeoJSON como texto)
    const features = new Collection({
      name: 'geo_features',
      type: 'base',
      listRule: viewerRule,
      viewRule: viewerRule,
      createRule: writerRule,
      updateRule: writerRule,
      deleteRule: writerRule,
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsId,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'label', type: 'text' },
        {
          name: 'geom_type',
          type: 'select',
          values: ['Polygon', 'LineString', 'Point'],
          maxSelect: 1,
          required: true,
        },
        { name: 'geometry', type: 'json', required: true, maxSize: 4000000 },
        { name: 'properties', type: 'json', maxSize: 500000 },
        { name: 'area_sqm', type: 'number' },
        { name: 'perimeter_m', type: 'number' },
        {
          name: 'source',
          type: 'select',
          values: ['draw', 'import'],
          maxSelect: 1,
        },
        { name: 'notes', type: 'text' },
        { name: 'created_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_geo_features_land ON geo_features (land_id)'],
    })
    app.save(features)

    // 3. Coleção de arquivos geográficos importados (KML/KMZ/GeoJSON)
    const files = new Collection({
      name: 'geo_files',
      type: 'base',
      listRule: viewerRule,
      viewRule: viewerRule,
      createRule: writerRule,
      updateRule: writerRule,
      deleteRule: writerRule,
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsId,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'name', type: 'text', required: true },
        {
          name: 'file',
          type: 'file',
          maxSelect: 1,
          maxSize: 26214400,
          mimeTypes: [
            'application/zip',
            'application/x-zip-compressed',
            'application/octet-stream',
            'application/vnd.google-earth.kmz',
            'application/vnd.google-earth.kml+xml',
            'application/xml',
            'text/xml',
            'application/json',
            'application/geo+json',
            'text/plain',
          ],
        },
        { name: 'geojson', type: 'json', required: true, maxSize: 12000000 },
        { name: 'is_visible', type: 'bool' },
        { name: 'feature_count', type: 'number', onlyInt: true },
        { name: 'source_format', type: 'select', values: ['kml', 'kmz', 'geojson'], maxSelect: 1 },
        { name: 'notes', type: 'text' },
        { name: 'created_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_geo_files_land ON geo_files (land_id)'],
    })
    app.save(files)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('geo_files'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('geo_features'))
    } catch (_) {}
    const lands = app.findCollectionByNameOrId('lands')
    for (const f of ['cadastro_origem', 'map_lat', 'map_lng']) {
      if (lands.fields.getByName(f)) lands.fields.removeByName(f)
    }
    app.save(lands)
  },
)
