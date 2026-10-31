migrate(
  (app) => {
    // 1. Criar usuário administrador inicial se não existir
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'ricardos.martins@hotmail.com')
    } catch (_) {
      const adminUser = new Record(users)
      adminUser.setEmail('ricardos.martins@hotmail.com')
      adminUser.setPassword('Skip@Pass')
      adminUser.setVerified(true)
      adminUser.set('name', 'Ricardo Martins (Administrador)')
      adminUser.set('role', 'admin')
      adminUser.set('phone', '(11) 98765-4321')
      app.save(adminUser)
    }

    // 2. Criar etapas padrão do processo imobiliário conforme especificação
    const stagesCol = app.findCollectionByNameOrId('stages')
    const initialStages = [
      { name: 'Captação do Terreno', color: '#3B82F6', order: 1 },
      { name: 'Validação de Potencial', color: '#0EA5E9', order: 2 },
      { name: 'Apresentação de Parceiros', color: '#6366F1', order: 3 },
      { name: 'Pré-Análise Construtor', color: '#8B5CF6', order: 4 },
      { name: 'Apresentação Estudo', color: '#EC4899', order: 5 },
      { name: 'Agenda Terrenistas x Construtores', color: '#F59E0B', order: 6 },
      { name: 'Estudo Aprofundado', color: '#D97706', order: 7 },
      { name: 'Apresentação de Propostas', color: '#10B981', order: 8 },
      { name: 'Negociação / Contrapropostas', color: '#059669', order: 9 },
      { name: 'Jurídico (Minuta para Análise)', color: '#14B8A6', order: 10 },
      { name: 'Landbank Parceiro', color: '#475569', order: 11 },
    ]

    const createdStages = {}
    for (const st of initialStages) {
      let existing
      try {
        existing = app.findFirstRecordByData('stages', 'name', st.name)
      } catch (_) {
        const rec = new Record(stagesCol)
        rec.set('name', st.name)
        rec.set('color', st.color)
        rec.set('order', st.order)
        rec.set('is_active', true)
        app.save(rec)
        existing = rec
      }
      createdStages[st.name] = existing.id
    }

    // 3. Configurações padrão de categorias e faixas
    const settingsCol = app.findCollectionByNameOrId('settings_crm')
    try {
      app.findFirstRecordByData('settings_crm', 'key', 'product_options')
    } catch (_) {
      const rec = new Record(settingsCol)
      rec.set('key', 'product_options')
      rec.set('description', 'Categorias de produtos e faixas de padrão para terrenos')
      rec.set(
        'data',
        JSON.stringify({
          categories: [
            'Residencial',
            'Condomínio',
            'Loteamento',
            'Vertical',
            'Minha Casa Minha Vida',
            'Comercial',
            'Misto',
            'Outros',
          ],
          tiers: ['Econômica', 'Média', 'Média-Alta', 'Alto Padrão'],
        }),
      )
      app.save(rec)
    }

    // 4. Cadastrar 2 terrenos de demonstração (claramente identificados como [Exemplo/Demonstração])
    const landsCol = app.findCollectionByNameOrId('lands')
    try {
      app.findFirstRecordByData('lands', 'code', 'TRN-0001')
    } catch (_) {
      const land1 = new Record(landsCol)
      land1.set('code', 'TRN-0001')
      land1.set('name', 'Gleba Primavera - Expansão Urbana (Exemplo)')
      land1.set('address', 'Av. dos Bandeirantes, s/n')
      land1.set('address_number', 's/n')
      land1.set('complement', 'Km 14')
      land1.set('neighborhood', 'Jardim Primavera')
      land1.set('city', 'Campinas')
      land1.set('state', 'SP')
      land1.set('zip_code', '13087-000')
      land1.set('maps_url', 'https://maps.google.com')
      land1.set('registry_numbers', '145.892, 145.893')
      land1.set('tax_id_iptu', '98421-00')
      land1.set('internal_id', 'CAMP-01')
      land1.set('stage_id', createdStages['Validação de Potencial'])
      land1.set('is_archived', false)
      land1.set('responsible_name', 'Ricardo Martins')
      land1.set('total_area', 45000)
      land1.set('usable_area', 38000)
      land1.set('lots_count', 2)
      land1.set('terrain_shape', 'Retangular com leve aclive')
      land1.set('topography', 'Leve aclive')
      land1.set('documentation_status', 'Regular / Matrículas individualizadas')
      land1.set(
        'area_features',
        'Frente ampla para avenida com 180m, rede de água e esgoto na porta',
      )
      land1.set('total_price', 13500000)
      land1.set('sqm_price', 300)
      land1.set('regional_sqm_price', 320)
      land1.set('regional_price_source', 'Pesquisa Secovi Campinas 2024')
      land1.set('price_research_date', '15/01/2025')
      land1.set('reference_price', 14400000)
      land1.set('is_estimated_price', false)
      land1.set('financial_notes', 'Aceita 30% em permuta financeira no local.')
      land1.set(
        'owners_data',
        JSON.stringify([
          {
            name: 'Espólio de Silva & Santos Empreendimentos',
            document_id: '12.345.678/0001-90',
            phone: '(19) 3211-9988',
            whatsapp: '(19) 99876-1234',
            email: 'contato@espoliosilva.com.br',
            address: 'Rua Barão de Jaguara, 1200 - Campinas/SP',
            share_percent: 100,
            notes: 'Inventário finalizado com alvará judicial apto para outorga.',
            preferences: 'Preferência por aporte inicial de R$ 4MM em dinheiro.',
          },
        ]),
      )
      land1.set('main_owner_name', 'Espólio de Silva & Santos')
      land1.set('has_partner', true)
      land1.set(
        'partners_data',
        JSON.stringify([
          {
            partner_name: 'Habita Engenharia e Desenvolvimento',
            contact_name: 'Eng. Paulo Roberto',
            phone: '(19) 98111-2233',
            email: 'paulo@habitaeng.com.br',
            partner_type: 'Co-incorporador',
            share_percent: 15,
            commercial_terms: 'Parceria técnica para estudo de massa e aprovação de projeto.',
            notes: 'Parceiro com histórico de aprovação ágil na prefeitura local.',
          },
        ]),
      )
      land1.set('main_partner_name', 'Habita Engenharia')
      land1.set('zoning', 'ZR-3 (Zona Residencial 3)')
      land1.set('urban_parameters', 'Uso residencial multifamiliar e loteamento fechado')
      land1.set('utilization_coefficient', 2.0)
      land1.set('occupancy_rate', 60)
      land1.set('permeability_rate', 20)
      land1.set('max_height', '18 pavimentos')
      land1.set('setbacks', 'Frente 5m, laterais 3m')
      land1.set('estimated_building_potential', 'Aproximadamente 76.000m² privativos')
      land1.set('environmental_restrictions', 'Faixa de preservação de 30m nos fundos já demarcada')
      land1.set('urban_restrictions', 'Diretriz viária para alargamento de calçada')
      land1.set('needs_public_consultation', true)
      land1.set('zoning_source', 'Plano Diretor Municipal LC 189/2018')
      land1.set(
        'technical_notes',
        'Excelente aproveitamento para condomínio fechado horizontal ou torres médias.',
      )
      land1.set('product_categories', JSON.stringify(['Loteamento', 'Vertical']))
      land1.set('product_tiers', JSON.stringify(['Média-Alta', 'Alto Padrão']))
      land1.set('product_faixa_display', 'Loteamento, Vertical / Média-Alta, Alto Padrão')
      land1.set('general_notes', 'Área estratégica com excelente potencial de valorização.')
      land1.set('next_action', 'Apresentar estudo de massa preliminar ao comitê de novos negócios')
      land1.set('return_date', '28/02/2025')
      land1.set('next_action_responsible', 'Ricardo Martins')
      land1.set('pending_issues', 'Aguardando certidão de diretrizes de esgoto pela concessionária')
      land1.set('has_pending_documents', true)
      app.save(land1)

      // Histórico inicial
      const historyCol = app.findCollectionByNameOrId('land_history')
      const h1 = new Record(historyCol)
      h1.set('land_id', land1.id)
      h1.set('action_type', 'creation')
      h1.set('description', 'Cadastro inicial do terreno efetuado no CRM')
      h1.set('user_name', 'Ricardo Martins')
      app.save(h1)

      const h2 = new Record(historyCol)
      h2.set('land_id', land1.id)
      h2.set('action_type', 'stage_change')
      h2.set('description', "Terreno avançado para 'Validação de Potencial'")
      h2.set('previous_stage', 'Captação do Terreno')
      h2.set('new_stage', 'Validação de Potencial')
      h2.set('user_name', 'Ricardo Martins')
      app.save(h2)

      // Tarefa inicial
      const tasksCol = app.findCollectionByNameOrId('land_tasks')
      const t1 = new Record(tasksCol)
      t1.set('land_id', land1.id)
      t1.set('land_code_name', 'TRN-0001 - Gleba Primavera')
      t1.set('title', 'Reunião de alinhamento de estudo preliminar com Habita Eng.')
      t1.set('description', 'Verificar diretrizes de ocupação e taxa de permeabilidade.')
      t1.set('due_date', '2025-03-05')
      t1.set('due_time', '14:30')
      t1.set('task_type', 'reunião')
      t1.set('priority', 'alta')
      t1.set('is_completed', false)
      t1.set('assigned_to_name', 'Ricardo Martins')
      app.save(t1)
    }

    // Terreno 2
    try {
      app.findFirstRecordByData('lands', 'code', 'TRN-0002')
    } catch (_) {
      const land2 = new Record(landsCol)
      land2.set('code', 'TRN-0002')
      land2.set('name', 'Terreno Central Metrô - São Paulo (Exemplo)')
      land2.set('address', 'Rua Vergueiro')
      land2.set('address_number', '2400')
      land2.set('neighborhood', 'Vila Mariana')
      land2.set('city', 'São Paulo')
      land2.set('state', 'SP')
      land2.set('zip_code', '04101-000')
      land2.set('maps_url', 'https://maps.google.com')
      land2.set('registry_numbers', '89.102')
      land2.set('tax_id_iptu', '034.120.0091-2')
      land2.set('internal_id', 'SP-VM-02')
      land2.set('stage_id', createdStages['Apresentação de Propostas'])
      land2.set('is_archived', false)
      land2.set('responsible_name', 'Ricardo Martins')
      land2.set('total_area', 3200)
      land2.set('usable_area', 3200)
      land2.set('lots_count', 1)
      land2.set('terrain_shape', 'Plano de esquina')
      land2.set('topography', 'Plano')
      land2.set('documentation_status', '100% regular sem ônus')
      land2.set('area_features', 'A 150m da estação de metrô, eixo de estruturação urbana (ZDU)')
      land2.set('total_price', 28800000)
      land2.set('sqm_price', 9000)
      land2.set('regional_sqm_price', 9500)
      land2.set('regional_price_source', 'Embraesp / FipeZAP 2024')
      land2.set('price_research_date', '10/02/2025')
      land2.set('reference_price', 30400000)
      land2.set('is_estimated_price', false)
      land2.set(
        'financial_notes',
        'Proprietários aceitam 40% em permuta física de apartamentos locais.',
      )
      land2.set(
        'owners_data',
        JSON.stringify([
          {
            name: 'Família Albuquerque Participações',
            document_id: '04.567.890/0001-11',
            phone: '(11) 3045-8899',
            whatsapp: '(11) 99123-4567',
            email: 'albuquerque@familiaholding.com.br',
            address: 'Av. Paulista, 1800 - São Paulo/SP',
            share_percent: 100,
            notes: 'Sócios representados pelo Dr. Fernando Albuquerque.',
            preferences: 'Interesse prioritário em construtoras com selo de sustentabilidade.',
          },
        ]),
      )
      land2.set('main_owner_name', 'Família Albuquerque')
      land2.set('has_partner', false)
      land2.set('partners_data', JSON.stringify([]))
      land2.set('zoning', 'ZEU (Zona Eixo de Estruturação da Transformação Urbana)')
      land2.set('urban_parameters', 'Incentivos de mobilidade urbana e adensamento')
      land2.set('utilization_coefficient', 4.0)
      land2.set('occupancy_rate', 70)
      land2.set('permeability_rate', 15)
      land2.set('max_height', 'Sem limite (observando cone aeroportuário)')
      land2.set('setbacks', 'Padrão PDE São Paulo')
      land2.set('estimated_building_potential', '12.800m² de área computável')
      land2.set('environmental_restrictions', 'Sem restrição ou vegetação nativa')
      land2.set('urban_restrictions', 'Fruição pública no térreo bonificada')
      land2.set('needs_public_consultation', false)
      land2.set('zoning_source', 'GeoSampa PDE SP')
      land2.set(
        'technical_notes',
        'Perfil ideal para torre mista residencial + estúdios e lojas no térreo.',
      )
      land2.set('product_categories', JSON.stringify(['Vertical', 'Misto']))
      land2.set('product_tiers', JSON.stringify(['Alto Padrão']))
      land2.set('product_faixa_display', 'Vertical, Misto / Alto Padrão')
      land2.set('general_notes', 'Oportunidade ímpar na Vila Mariana próximo ao metrô.')
      land2.set(
        'next_action',
        'Apresentar propostas financeiras de duas grandes construtoras aos sócios',
      )
      land2.set('return_date', '03/03/2025')
      land2.set('next_action_responsible', 'Ricardo Martins')
      land2.set('pending_issues', 'Nenhuma pendência ativa.')
      land2.set('has_pending_documents', false)
      app.save(land2)

      // Proposta cadastrada no terreno 2
      const proposalsCol = app.findCollectionByNameOrId('land_proposals')
      const p1 = new Record(proposalsCol)
      p1.set('land_id', land2.id)
      p1.set('proponent_name', 'Even Construtora e Incorporadora')
      p1.set('proposal_type', 'Proposta')
      p1.set('amount', 27500000)
      p1.set('date', '20/02/2025')
      p1.set('status', 'Em Análise')
      p1.set(
        'terms_and_conditions',
        'R$ 15MM em moeda corrente no ato da escritura definitiva + 12 unidades autônomas no futuro empreendimento.',
      )
      p1.set('notes', 'Proposta formal com validade de 30 dias corridos.')
      p1.set('created_by_name', 'Ricardo Martins')
      app.save(p1)

      // Histórico
      const historyCol = app.findCollectionByNameOrId('land_history')
      const h3 = new Record(historyCol)
      h3.set('land_id', land2.id)
      h3.set('action_type', 'creation')
      h3.set('description', 'Cadastro inicial do terreno no CRM')
      h3.set('user_name', 'Ricardo Martins')
      app.save(h3)

      const h4 = new Record(historyCol)
      h4.set('land_id', land2.id)
      h4.set('action_type', 'proposal')
      h4.set(
        'description',
        'Recebimento de proposta formal de Even Construtora no valor de R$ 27.500.000',
      )
      h4.set('user_name', 'Ricardo Martins')
      app.save(h4)
    }
  },
  (app) => {
    // down logic if needed
  },
)
