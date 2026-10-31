migrate(
  (app) => {
    // 1. Atualizar a coleção users para suportar o role 'parceiro'
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    const roleField = users.fields.getByName('role')
    if (roleField) {
      // O role precisa ter ['admin', 'gestor', 'colaborador', 'consulta', 'parceiro']
      users.fields.removeByName('role')
      users.fields.add(
        new SelectField({
          name: 'role',
          values: ['admin', 'gestor', 'colaborador', 'consulta', 'parceiro'],
          maxSelect: 1,
        }),
      )
    }

    // Campo de vínculo opcional direto do user ao parceiro
    if (!users.fields.getByName('partner_id')) {
      users.fields.add(
        new TextField({
          name: 'partner_id',
        }),
      )
    }
    app.save(users)

    // 2. Criar coleção partners (cadastro principal de parceiros)
    const partnersCol = new Collection({
      name: 'partners',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (@request.auth.role != 'parceiro' || user_id = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (@request.auth.role != 'parceiro' || user_id = @request.auth.id)",
      createRule: "@request.auth.id != '' && @request.auth.role != 'parceiro'",
      updateRule: "@request.auth.id != '' && @request.auth.role != 'parceiro'",
      deleteRule: "@request.auth.id != '' && @request.auth.role != 'parceiro'",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'partner_type', type: 'text' }, // Co-incorporador, Construtor, Corretor Parceiro, Engenharia, Fundo, etc.
        { name: 'contact_name', type: 'text' },
        { name: 'phone', type: 'text' },
        { name: 'whatsapp', type: 'text' },
        { name: 'email', type: 'email' },
        { name: 'notes', type: 'text' },
        { name: 'is_active', type: 'bool' },
        // Dados de login associado
        { name: 'user_id', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'login_email', type: 'text' },
        { name: 'has_login', type: 'bool' },
        // Permissões estruturadas:
        // can_view_all_lands: bool (se vê tudo)
        // allowed_stages: json (array de stage_ids liberados em lote)
        // allowed_land_ids: json (array de ids de terrenos liberados individualmente)
        // default_permission: select ('view', 'comment', 'attach')
        // land_permissions: json ({ [land_id]: 'view' | 'comment' | 'attach' })
        {
          name: 'default_permission',
          type: 'select',
          values: ['view', 'comment', 'attach'],
          maxSelect: 1,
        },
        { name: 'allowed_stages', type: 'json' },
        { name: 'allowed_land_ids', type: 'json' },
        { name: 'land_permissions', type: 'json' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_partners_name ON partners (name)',
        'CREATE INDEX idx_partners_user ON partners (user_id)',
      ],
    })
    app.save(partnersCol)

    // 3. Atualizar regras de acesso da coleção lands para restringir parceiros
    // Usuários com role != 'parceiro' veem todos os terrenos.
    // Parceiros só têm acesso de listagem/visualização aos terrenos autorizados.
    const landsCol = app.findCollectionByNameOrId('lands')
    landsCol.listRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    landsCol.viewRule =
      "@request.auth.id != '' && (@request.auth.role != 'parceiro' || @collection.partners.user_id ?= @request.auth.id)"
    // Parceiros NÃO podem criar ou excluir terrenos
    landsCol.createRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    landsCol.deleteRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    // Atualização de terrenos é restrita a membros internos
    landsCol.updateRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    app.save(landsCol)

    // 4. Migrar o parceiro existente 'Habita Engenharia e Desenvolvimento' para a coleção partners
    try {
      const existingLand = app.findFirstRecordByData('lands', 'code', 'TRN-0001')
      const rec = new Record(partnersCol)
      rec.set('name', 'Habita Engenharia e Desenvolvimento')
      rec.set('partner_type', 'Co-incorporador')
      rec.set('contact_name', 'Eng. Paulo Roberto')
      rec.set('phone', '(19) 98111-2233')
      rec.set('whatsapp', '(19) 98111-2233')
      rec.set('email', 'paulo@habitaeng.com.br')
      rec.set(
        'notes',
        'Parceiro técnico para estudo de massa e aprovação de projeto com histórico ágil na prefeitura local.',
      )
      rec.set('is_active', true)
      rec.set('has_login', false)
      rec.set('default_permission', 'view')
      rec.set('allowed_stages', JSON.stringify([]))
      rec.set('allowed_land_ids', JSON.stringify([existingLand.id]))
      rec.set('land_permissions', JSON.stringify({ [existingLand.id]: 'attach' }))
      app.save(rec)
    } catch (_) {}
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('partners')
      app.delete(col)
    } catch (_) {}
  },
)
