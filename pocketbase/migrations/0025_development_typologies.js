// Migration 0025 — Etapa 1 do "Mercado v2" (DADOS): tipologias de
// empreendimento e série mensal por tipologia, com backfill a partir das
// tabelas de vendas existentes (development_sales_tables.units_data).
//
// Regras acordadas:
// - Nunca DELETE/DROP: a reversão (down) é no-op seguro e registros
//   substituídos são arquivados (is_archived + motivo/data).
// - Valores derivados (R$/m², deságio, VSO) NÃO são gravados — Etapa 2.
// - Padrão NBR 12721 do import: area_origem = 'total' (área de book já
//   inclui varanda → area_varanda = 0, nunca somada duas vezes).
// - Idempotente: coleções só são criadas se não existirem; o backfill
//   pula meses já preenchidos (chave por tabela de origem).
migrate(
  (app) => {
    // Regras de acesso no padrão das coleções de mercado (0015):
    // parceiro não lê dados de mercado; 'consulta' só visualiza.
    const viewerRule = "@request.auth.id != '' && @request.auth.role != 'parceiro'"
    const writerRule =
      "@request.auth.id != '' && @request.auth.role != 'parceiro' && @request.auth.role != 'consulta'"

    // 1. development_typologies — uma tipologia (planta) por empreendimento
    let typCol = null
    try {
      typCol = app.findCollectionByNameOrId('development_typologies')
    } catch (e) {
      typCol = null
    }

    if (!typCol) {
      const developmentsCol = app.findCollectionByNameOrId('developments')
      typCol = new Collection({
        name: 'development_typologies',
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
            collectionId: developmentsCol.id,
            maxSelect: 1,
            required: true,
            cascadeDelete: true,
          },
          { name: 'name', type: 'text', required: true },
          { name: 'dormitorios', type: 'number', onlyInt: true },
          { name: 'suites', type: 'number', onlyInt: true },
          { name: 'vagas', type: 'number', onlyInt: true },
          { name: 'area_coberta', type: 'number' },
          { name: 'area_varanda', type: 'number' },
          { name: 'area_descoberta', type: 'number' },
          { name: 'area_terreno', type: 'number' },
          // NBR 12721: de onde vem a área privativa informada pela fonte.
          // 'total' = área de book (já inclui varanda) → varanda nunca somada 2x.
          { name: 'area_origem', type: 'select', values: ['coberta', 'total'], maxSelect: 1 },
          { name: 'unidades_total', type: 'number', onlyInt: true },
          { name: 'is_archived', type: 'bool' },
          { name: 'archived_at', type: 'date' },
          { name: 'archived_reason', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_dev_typologies_dev ON development_typologies (development_id)',
          'CREATE INDEX idx_dev_typologies_name ON development_typologies (development_id, name)',
          'CREATE UNIQUE INDEX idx_dev_typologies_dev_name ON development_typologies (development_id, name)',
        ],
      })
      app.save(typCol)
    }

    // 2. development_typology_monthly — série mensal por tipologia.
    // Unicidade por (typology_id, mes_referencia) entre os ATIVOS é garantida
    // NO NÍVEL DA APLICAÇÃO (arquiva-antes-de-inserir — PocketBase não tem
    // índice único parcial confiável aqui). O índice único do banco inclui
    // source_hash, permitindo histórico de fontes anteriores arquivado.
    let monthlyCol = null
    try {
      monthlyCol = app.findCollectionByNameOrId('development_typology_monthly')
    } catch (e) {
      monthlyCol = null
    }

    if (!monthlyCol) {
      monthlyCol = new Collection({
        name: 'development_typology_monthly',
        type: 'base',
        listRule: viewerRule,
        viewRule: viewerRule,
        createRule: writerRule,
        updateRule: writerRule,
        deleteRule: writerRule,
        fields: [
          {
            name: 'typology_id',
            type: 'relation',
            collectionId: typCol.id,
            maxSelect: 1,
            required: true,
            cascadeDelete: true,
          },
          // Sempre o dia 1 do mês de referência (00:00:00.000Z)
          { name: 'mes_referencia', type: 'date', required: true },
          { name: 'preco_tabela', type: 'number' },
          // ticket_liquido validado <= preco_tabela quando ambos presentes
          { name: 'ticket_liquido', type: 'number' },
          { name: 'estoque', type: 'number', onlyInt: true },
          { name: 'vendas_mes', type: 'number', onlyInt: true },
          { name: 'lancadas_mes', type: 'number', onlyInt: true },
          { name: 'distratos_mes', type: 'number', onlyInt: true },
          { name: 'source_hash', type: 'text' },
          { name: 'source_file_name', type: 'text' },
          { name: 'is_archived', type: 'bool' },
          { name: 'archived_at', type: 'date' },
          { name: 'archived_reason', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_typology_monthly_source ON development_typology_monthly (typology_id, mes_referencia, source_hash)',
          'CREATE INDEX idx_typology_monthly_hash ON development_typology_monthly (source_hash)',
          'CREATE INDEX idx_typology_monthly_typ ON development_typology_monthly (typology_id, mes_referencia)',
        ],
      })
      app.save(monthlyCol)
    }

    // 3. Backfill: preenche tipologias + série mensal a partir das tabelas
    // antigas, mantendo development_sales_tables 100% intactas (dual data).
    const tables = app.findRecordsByFilter(
      'development_sales_tables',
      'id != ""',
      'created',
      10000,
      0,
    )
    const maxCountByTyp = {}
    const firstMonthByTyp = {}

    for (let ti = 0; ti < tables.length; ti++) {
      const table = tables[ti]
      const devId = table.getString('development_id')
      const refDate = String(table.getString('reference_date') || '')
      const month = refDate.slice(0, 7) + '-01'
      if (!devId || month.length !== 10) continue

      let units = []
      try {
        units = JSON.parse(table.getString('units_data') || '[]')
      } catch (e) {
        units = []
      }
      if (!units || !units.length) continue

      // Agrupa unidades da tabela por tipologia
      const groups = {}
      for (let ui = 0; ui < units.length; ui++) {
        const u = units[ui] || {}
        const areaU = Number(u.private_area) || 0
        const name =
          String(u.typology || u.typologia || '').trim() || (areaU > 0 ? areaU + ' m2' : 'Padrao')
        if (!groups[name]) groups[name] = []
        groups[name].push(u)
      }

      for (const name in groups) {
        const gUnits = groups[name]

        let typ = null
        try {
          typ = app.findFirstRecordByFilter(
            'development_typologies',
            'development_id = {:d} && name = {:n}',
            { d: devId, n: name },
          )
        } catch (e) {
          typ = null
        }

        if (!typ) {
          typ = new Record(typCol)
          typ.set('development_id', devId)
          typ.set('name', name)
          // Dormitórios inferidos do nome ("2 dorms", "3 quartos", "2Q"...)
          const m = name.toLowerCase().match(/(\d+)\s*(dormitorios?|dorms?|quartos?|q|d)\b/)
          if (m) typ.set('dormitorios', parseInt(m[1], 10))
          typ.set('area_origem', 'total')
          typ.set('area_varanda', 0)
          typ.set('is_archived', false)
          app.save(typ)
        } else if (typ.getBool('is_archived')) {
          typ.set('is_archived', false)
          typ.set('archived_at', null)
          typ.set('archived_reason', '')
          app.save(typ)
        }

        const typId = typ.id
        const count = gUnits.length
        if (!maxCountByTyp[typId] || maxCountByTyp[typId] < count) maxCountByTyp[typId] = count

        // Área representativa: menor área privativa positiva da tipologia
        let area = 0
        for (let ui = 0; ui < gUnits.length; ui++) {
          const a = Number(gUnits[ui].private_area) || 0
          if (a > 0 && (area === 0 || a < area)) area = a
        }
        if (area > 0 && typ.getInt('area_coberta', 0) !== area) {
          typ.set('area_coberta', area)
          app.save(typ)
        }

        // Mês já coberto? (idempotência do backfill)
        let existingMonth = null
        try {
          existingMonth = app.findFirstRecordByFilter(
            'development_typology_monthly',
            'typology_id = {:t} && mes_referencia = {:m}',
            { t: typId, m: month + ' 00:00:00.000Z' },
          )
        } catch (e) {
          existingMonth = null
        }
        if (existingMonth) continue

        // Preço de tabela do mês: menor preço de tabela positivo da tipologia;
        // sem tabela, usa o menor preço vendido (dado cru, sem derivados).
        let preco = 0
        for (let ui = 0; ui < gUnits.length; ui++) {
          const p = Number(gUnits[ui].table_price) || 0
          if (p > 0 && (preco === 0 || p < preco)) preco = p
        }
        if (preco === 0) {
          for (let ui = 0; ui < gUnits.length; ui++) {
            const p = Number(gUnits[ui].sold_price) || 0
            if (p > 0 && (preco === 0 || p < preco)) preco = p
          }
        }

        let estoque = 0
        let vendas = 0
        for (let ui = 0; ui < gUnits.length; ui++) {
          const s = String(gUnits[ui].status || '')
          if (s === 'vendida') vendas++
          else estoque++
        }

        const isFirstMonth = !firstMonthByTyp[typId]
        if (isFirstMonth) firstMonthByTyp[typId] = month

        const rec = new Record(monthlyCol)
        rec.set('typology_id', typId)
        rec.set('mes_referencia', month + ' 00:00:00.000Z')
        rec.set('preco_tabela', preco)
        rec.set('estoque', estoque)
        rec.set('vendas_mes', vendas)
        rec.set('lancadas_mes', isFirstMonth ? count : 0)
        rec.set('source_hash', 'backfill_' + table.id)
        rec.set('source_file_name', table.getString('source_file_name'))
        rec.set('is_archived', false)
        app.save(rec)
      }
    }

    // unidades_total = maior contagem mensal observada por tipologia
    for (const typId in maxCountByTyp) {
      let typ = null
      try {
        typ = app.findRecordById('development_typologies', typId)
      } catch (e) {
        typ = null
      }
      if (typ && typ.getInt('unidades_total', 0) < maxCountByTyp[typId]) {
        typ.set('unidades_total', maxCountByTyp[typId])
        app.save(typ)
      }
    }
  },
  (app) => {
    // Reverso seguro: NADA é removido (política "arquivar, nunca DELETE").
  },
)
