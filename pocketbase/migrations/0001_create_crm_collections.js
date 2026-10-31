migrate(
  (app) => {
    // 1. Atualizar campos da coleção users para incluir role
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('role')) {
      users.fields.add(
        new SelectField({
          name: 'role',
          values: ['admin', 'gestor', 'colaborador', 'consulta'],
          maxSelect: 1,
        }),
      )
    }
    if (!users.fields.getByName('phone')) {
      users.fields.add(
        new TextField({
          name: 'phone',
        }),
      )
    }
    app.save(users)

    // 2. Coleção de Etapas do Kanban (stages)
    const stagesCol = new Collection({
      name: 'stages',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'color', type: 'text', required: true },
        { name: 'order', type: 'number', required: true },
        { name: 'is_active', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_stages_order ON stages (order)'],
    })
    app.save(stagesCol)

    // 3. Coleção de Terrenos (lands)
    const landsCol = new Collection({
      name: 'lands',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        // Identificação e localização
        { name: 'code', type: 'text', required: true },
        { name: 'name', type: 'text', required: true },
        { name: 'address', type: 'text' },
        { name: 'address_number', type: 'text' },
        { name: 'complement', type: 'text' },
        { name: 'neighborhood', type: 'text' },
        { name: 'city', type: 'text', required: true },
        { name: 'state', type: 'text', required: true },
        { name: 'zip_code', type: 'text' },
        { name: 'maps_url', type: 'text' },
        { name: 'registry_numbers', type: 'text' }, // matrículas separadas por vírgula ou JSON
        { name: 'tax_id_iptu', type: 'text' },
        { name: 'internal_id', type: 'text' },

        // Etapa & status
        { name: 'stage_id', type: 'relation', collectionId: stagesCol.id, maxSelect: 1 },
        { name: 'is_archived', type: 'bool' },
        { name: 'responsible_id', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'responsible_name', type: 'text' },

        // Informações da área
        { name: 'total_area', type: 'number' }, // m²
        { name: 'usable_area', type: 'number' }, // m²
        { name: 'lots_count', type: 'number' },
        { name: 'terrain_shape', type: 'text' },
        { name: 'topography', type: 'text' },
        { name: 'documentation_status', type: 'text' },
        { name: 'area_features', type: 'text' },

        // Informações financeiras
        { name: 'total_price', type: 'number' }, // R$
        { name: 'sqm_price', type: 'number' }, // R$/m²
        { name: 'regional_sqm_price', type: 'number' }, // Preço médio região R$/m²
        { name: 'regional_price_source', type: 'text' },
        { name: 'price_research_date', type: 'text' },
        { name: 'reference_price', type: 'number' }, // Estimado ref R$
        { name: 'is_estimated_price', type: 'bool' },
        { name: 'financial_notes', type: 'text' },

        // Proprietário(s) - estruturado em JSON para permitir múltiplos com % e contatos
        // [ { name, document_id, phone, whatsapp, email, address, share_percent, notes, preferences } ]
        { name: 'owners_data', type: 'json' },
        { name: 'main_owner_name', type: 'text' },

        // Parceiros - estruturado em JSON para múltiplos parceiros com condições e %
        // [ { has_partner: bool, partner_name, contact_name, phone, email, partner_type, share_percent, commercial_terms, notes } ]
        { name: 'partners_data', type: 'json' },
        { name: 'has_partner', type: 'bool' },
        { name: 'main_partner_name', type: 'text' },

        // Zoneamento e potencial construtivo
        { name: 'zoning', type: 'text' },
        { name: 'urban_parameters', type: 'text' },
        { name: 'utilization_coefficient', type: 'number' },
        { name: 'occupancy_rate', type: 'number' },
        { name: 'permeability_rate', type: 'number' },
        { name: 'max_height', type: 'text' },
        { name: 'setbacks', type: 'text' },
        { name: 'estimated_building_potential', type: 'text' },
        { name: 'environmental_restrictions', type: 'text' },
        { name: 'urban_restrictions', type: 'text' },
        { name: 'needs_public_consultation', type: 'bool' },
        { name: 'zoning_consultation_url', type: 'text' },
        { name: 'zoning_consultation_date', type: 'text' },
        { name: 'zoning_source', type: 'text' },
        { name: 'technical_notes', type: 'text' },

        // Produto / Faixa
        { name: 'product_categories', type: 'json' }, // ["Residencial", "Condomínio", ...]
        { name: 'product_tiers', type: 'json' }, // ["Alto Padrão", ...]
        { name: 'product_faixa_display', type: 'text' }, // string amigável para busca e visualização rápida

        // Observações e Próximas Ações
        { name: 'general_notes', type: 'text' },
        { name: 'next_action', type: 'text' },
        { name: 'return_date', type: 'text' },
        { name: 'next_action_responsible', type: 'text' },
        { name: 'pending_issues', type: 'text' },
        { name: 'has_pending_documents', type: 'bool' },

        // Autodates
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_lands_code ON lands (code)',
        'CREATE INDEX idx_lands_stage ON lands (stage_id)',
        'CREATE INDEX idx_lands_city ON lands (city)',
        'CREATE INDEX idx_lands_created ON lands (created DESC)',
      ],
    })
    app.save(landsCol)

    // 4. Coleção de Anexos / Documentos (land_documents) com file storage real
    const docsCol = new Collection({
      name: 'land_documents',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
          required: true,
        },
        { name: 'title', type: 'text', required: true },
        { name: 'category', type: 'text', required: true }, // Matrícula, Escritura, Topografia, Viabilidade, Zoneamento, Fotos, Propostas, Contratos, Minutas, Outros
        { name: 'file', type: 'file', maxSelect: 1, maxSize: 52428800 }, // 50MB por arquivo
        { name: 'version', type: 'number' },
        { name: 'notes', type: 'text' },
        { name: 'is_pending', type: 'bool' }, // documento pendente a ser entregue
        { name: 'uploaded_by_id', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'uploaded_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_land_docs_land ON land_documents (land_id)'],
    })
    app.save(docsCol)

    // 5. Histórico e Acompanhamento do Terreno (land_history)
    const historyCol = new Collection({
      name: 'land_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
          required: true,
        },
        { name: 'action_type', type: 'text', required: true }, // stage_change, update, document_add, meeting, proposal, note, creation
        { name: 'description', type: 'text', required: true },
        { name: 'previous_stage', type: 'text' },
        { name: 'new_stage', type: 'text' },
        { name: 'user_id', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'user_name', type: 'text' },
        { name: 'details_json', type: 'json' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_land_history_land_created ON land_history (land_id, created DESC)',
      ],
    })
    app.save(historyCol)

    // 6. Propostas e Contrapropostas (land_proposals)
    const proposalsCol = new Collection({
      name: 'land_proposals',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
          required: true,
        },
        { name: 'proponent_name', type: 'text', required: true },
        { name: 'proposal_type', type: 'text' }, // Proposta, Contraproposta
        { name: 'amount', type: 'number', required: true },
        { name: 'date', type: 'text', required: true },
        { name: 'status', type: 'text', required: true }, // Em Análise, Aceita, Recusada, Contraproposta Enviada
        { name: 'terms_and_conditions', type: 'text' },
        { name: 'notes', type: 'text' },
        { name: 'created_by_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_land_proposals_land ON land_proposals (land_id, created DESC)'],
    })
    app.save(proposalsCol)

    // 7. Tarefas e Agenda (land_tasks)
    const tasksCol = new Collection({
      name: 'land_tasks',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: landsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'land_code_name', type: 'text' },
        { name: 'title', type: 'text', required: true },
        { name: 'description', type: 'text' },
        { name: 'due_date', type: 'text' },
        { name: 'due_time', type: 'text' },
        { name: 'task_type', type: 'text' }, // reunião, visita, retorno, pendência_documental, análise, outros
        { name: 'priority', type: 'text' }, // alta, média, baixa
        { name: 'is_completed', type: 'bool' },
        { name: 'assigned_to_name', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_land_tasks_due ON land_tasks (due_date)',
        'CREATE INDEX idx_land_tasks_land ON land_tasks (land_id)',
      ],
    })
    app.save(tasksCol)

    // 8. Configurações gerais (settings_crm) - para produtos/faixas personalizadas e opções do sistema
    const settingsCol = new Collection({
      name: 'settings_crm',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'key', type: 'text', required: true },
        { name: 'data', type: 'json', required: true },
        { name: 'description', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_settings_key ON settings_crm (key)'],
    })
    app.save(settingsCol)
  },
  (app) => {
    const collections = [
      'settings_crm',
      'land_tasks',
      'land_proposals',
      'land_history',
      'land_documents',
      'lands',
      'stages',
    ]
    for (const name of collections) {
      try {
        const col = app.findCollectionByNameOrId(name)
        app.delete(col)
      } catch (_) {}
    }
  },
)
