// pocketbase/hooks/ai-land-create.pb.js
// "Cadastrar com IA" — backend do assistente de cadastro de terrenos.
// O agente nativo (cadastrador-terrenos) conversa e extrai os dados; estas rotas
// fazem a ponte: stream de chat, extração de texto de documentos anexados e a
// gravação FINAL do terreno pela MESMA lógica/coleções do formulário convencional.

routerAdd(
  'POST',
  '/backend/v1/ai-land/chat',
  (e) => {
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Faça login para usar o assistente.')
    const role = auth.getString('role')
    if (role === 'parceiro') {
      return e.json(403, { error: 'Somente a equipe interna pode cadastrar terrenos.' })
    }
    if (!e.hasSuperuserAuth() && ['admin', 'gestor', 'colaborador'].indexOf(role) === -1) {
      return e.json(403, { error: 'Somente a equipe interna pode cadastrar terrenos.' })
    }

    const body = e.requestInfo().body || {}
    const message = (body.message || '').trim()
    if (!message) return e.badRequestError('message é obrigatório')
    const docTexts = Array.isArray(body.doc_texts) ? body.doc_texts : []

    // Monta a mensagem enriquecida: texto do usuário + conteúdo dos documentos.
    let full = message
    for (const d of docTexts) {
      const label = (d.name || 'documento') + (d.analyzed ? '' : ' (não processável)')
      full +=
        '\n\n[DOCUMENTO anexado: ' + label + ']\n' + (d.content || d.error || '').slice(0, 30000)
    }

    try {
      const conv = $ai
        .agent('cadastrador-terrenos')
        .getOrCreateConversation({ user_id: auth.id, id: body.conversation_id || null })
      const iter = $ai.agent('cadastrador-terrenos').chat({
        user_id: auth.id,
        conversation_id: conv.id,
        message: full,
        stream: true,
      })
      e.response.header().set('Content-Type', 'text/event-stream')
      e.response.header().set('Cache-Control', 'no-cache')
      e.response.header().set('X-Conversation-Id', conv.id)
      $response.stream(e, iter)
    } catch (err) {
      if (err instanceof SkipAiConfigError) {
        return e.json(503, { error: 'Assistente de IA temporariamente indisponível.' })
      }
      if (err instanceof SkipAiAgentsError) {
        const status = err.status || 500
        return e.json(status, {
          error: status >= 500 ? 'Falha na conversa com o assistente.' : err.message,
        })
      }
      if (err instanceof SkipAiError) {
        const status = err.status || 502
        return e.json(status, {
          error: status >= 500 ? 'Assistente de IA temporariamente indisponível.' : err.message,
        })
      }
      throw err
    }
  },
  $apis.requireAuth(),
)

// Analisa os arquivos anexados na conversa (multipart "files") e devolve, para cada
// um, o texto extraído (quando possível), o tipo identificado e a categoria sugerida
// para a aba de documentos. Nada é gravado aqui — a gravação acontece no confirm.
routerAdd(
  'POST',
  '/backend/v1/ai-land/analyze-docs',
  (e) => {
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Faça login para usar o assistente.')
    if (auth.getString('role') === 'parceiro') {
      return e.json(403, { error: 'Somente a equipe interna pode anexar documentos.' })
    }
    if (
      !e.hasSuperuserAuth() &&
      ['admin', 'gestor', 'colaborador'].indexOf(auth.getString('role')) === -1
    ) {
      return e.json(403, { error: 'Somente a equipe interna pode anexar documentos.' })
    }

    const files = e.findUploadedFiles('files')
    if (!files || files.length === 0) return e.badRequestError('Nenhum arquivo enviado.')
    if (files.length > 8) return e.badRequestError('Envie no máximo 8 arquivos por vez.')

    const out = []
    for (const f of files) {
      const name = f.filename || 'arquivo'
      const size = f.size || 0
      const lower = name.toLowerCase()
      const item = {
        name: name,
        size: size,
        analyzed: false,
        content: '',
        error: '',
        doc_type: '',
        category: 'Outros Arquivos',
      }

      const isDocLike =
        lower.endsWith('.pdf') ||
        lower.endsWith('.docx') ||
        lower.endsWith('.xlsx') ||
        lower.endsWith('.pptx')

      if (!isDocLike) {
        // Imagem, KML/KMZ, DWG e afins: não há conversor de texto disponível.
        if (/\.(png|jpe?g|gif|webp|bmp|tiff?)$/.test(lower)) {
          item.doc_type = 'Imagem/Foto'
          item.category = /foto|img|photo/.test(lower) ? 'Fotos do Terreno' : 'Outros Arquivos'
        } else if (/\.(kml|kmz|dwg|dxf|shp|zip)$/.test(lower)) {
          item.doc_type = 'Arquivo de Mapeamento'
          item.category = 'Levantamento Topográfico'
        } else {
          item.doc_type = 'Arquivo'
        }
        item.error = 'Arquivo armazenado sem análise de conteúdo (formato não textual).'
        out.push(item)
        continue
      }

      try {
        const { markdown, truncated } = $documents.toMarkdown({ file: f })
        item.analyzed = true
        item.content = markdown || ''
        item.error = truncated ? 'Documento longo: conteúdo truncado na análise.' : ''
        // Tipo/categoria heurística pelo conteúdo (matrícula, escritura, topografia…)
        const txt = item.content.toLowerCase()
        if (
          txt.indexOf('matrícula') !== -1 ||
          txt.indexOf('matricula') !== -1 ||
          txt.indexOf('registro de imóveis') !== -1
        ) {
          item.doc_type = 'Matrícula imobiliária'
          item.category = 'Matrícula'
        } else if (txt.indexOf('escritura') !== -1) {
          item.doc_type = 'Escritura'
          item.category = 'Escritura'
        } else if (
          txt.indexOf('levantamento') !== -1 ||
          txt.indexOf('topográfic') !== -1 ||
          txt.indexOf('topografic') !== -1 ||
          txt.indexOf('memorial descritivo') !== -1
        ) {
          item.doc_type = 'Levantamento topográfico'
          item.category = 'Levantamento Topográfico'
        } else if (txt.indexOf('proposta') !== -1) {
          item.doc_type = 'Proposta comercial'
          item.category = 'Propostas'
        } else if (
          txt.indexOf('cpf') !== -1 &&
          (txt.indexOf('identidade') !== -1 || txt.indexOf('rg ') !== -1)
        ) {
          item.doc_type = 'Documento de identificação'
          item.category = 'Documentos do Proprietário'
        } else {
          item.doc_type = 'Documento'
        }
      } catch (err) {
        const status = err && err.status
        if (status === 422) {
          item.error =
            err.message ||
            'Não foi possível extrair texto deste documento (pode ser digitalizado, sem texto selecionável).'
        } else if (status === 413) {
          item.error = 'Arquivo muito grande para análise (limite de 10 MB).'
        } else {
          item.error = 'Não foi possível processar este arquivo.'
        }
      }
      out.push(item)
    }
    return e.json(200, { items: out })
  },
  $apis.requireAuth(),
)

// Confirmação: grava o terreno pela MESMA lógica/coleções do formulário convencional.
// O corpo é o rascunho já conferido pelo usuário na conversa (draft).
routerAdd(
  'POST',
  '/backend/v1/ai-land/confirm',
  (e) => {
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Faça login para usar o assistente.')
    if (auth.getString('role') === 'parceiro') {
      return e.json(403, { error: 'Somente a equipe interna pode cadastrar terrenos.' })
    }
    if (
      !e.hasSuperuserAuth() &&
      ['admin', 'gestor', 'colaborador'].indexOf(auth.getString('role')) === -1
    ) {
      return e.json(403, { error: 'Somente a equipe interna pode cadastrar terrenos.' })
    }

    const body = e.requestInfo().body || {}
    const draft = body.draft || {}
    const files = e.findUploadedFiles('files') // arquivos vindos da conversa

    // ---- Validações mínimas (mesmas do formulário) ----
    const name = (draft.name || '').trim()
    const city = (draft.city || '').trim()
    const state = (draft.state || '').trim().toUpperCase()
    if (!name) return e.badRequestError('Informe a identificação do terreno antes de cadastrar.')
    if (!city) return e.badRequestError('Informe a cidade do terreno antes de cadastrar.')
    if (!state) return e.badRequestError('Informe a UF do terreno antes de cadastrar.')

    // ---- Duplicidade (nome e matrícula) — lógica inline (JSVM: pools isolados) ----
    const wanted = name.toLowerCase()
    const incomingRegs = (draft.registry_numbers || '')
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    let dup = null
    if (wanted || incomingRegs.length > 0) {
      const rows = e.app.findRecordsByFilter('lands', 'is_archived != true', '-created', 200, 0)
      for (const r of rows) {
        const rName = r.getString('name').trim().toLowerCase()
        if (wanted && rName && rName === wanted) {
          dup = { code: r.getString('code'), name: r.getString('name'), reason: 'nome' }
          break
        }
        const rRegs = (r.getString('registry_numbers') || '')
          .split(/[,;\s]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
        let matched = false
        for (const reg of incomingRegs) {
          if (reg && rRegs.indexOf(reg) !== -1) matched = true
        }
        if (matched) {
          dup = { code: r.getString('code'), name: r.getString('name'), reason: 'matrícula' }
          break
        }
      }
    }
    if (dup && !body.force) {
      return e.json(409, {
        duplicate: true,
        message:
          'Possível cadastro duplicado (' +
          dup.reason +
          '): já existe o terreno "' +
          dup.name +
          '" (' +
          dup.code +
          '). Revise ou confirme novamente para cadastrar assim mesmo.',
      })
    }

    // ---- Etapa inicial e código único (padrão do sistema) ----
    let stage = null
    if (body.default_stage_id) {
      try {
        stage = e.app.findRecordById('stages', body.default_stage_id)
      } catch (_) {}
    }
    if (!stage) {
      try {
        const active = e.app.findRecordsByFilter('stages', 'is_active = true', 'order', 1, 0)
        if (active.length > 0) stage = active[0]
      } catch (_) {}
    }
    if (!stage) return e.badRequestError('Nenhuma etapa ativa configurada no sistema.')

    const num = (v) => {
      const n =
        typeof v === 'number'
          ? v
          : parseFloat(
              String(v || '')
                .replace(/\s/g, '')
                .replace(/\.(?=\d{3}\b)/g, '')
                .replace(',', '.'),
            )
      return isNaN(n) ? undefined : n
    }

    // ---- Monta o payload EXATAMENTE como o formulário convencional ----
    let maxNum = 0
    try {
      const rows = e.app.findRecordsByFilter('lands', 'id != ""', '-created', 500, 0)
      for (const r of rows) {
        const m = r.getString('code').match(/TRN-(\d+)/i)
        if (m) {
          const n = parseInt(m[1], 10)
          if (n > maxNum) maxNum = n
        }
      }
    } catch (_) {}
    const code = 'TRN-' + String(maxNum + 1).padStart(4, '0')
    const owner = draft.owner_name
      ? [
          {
            name: draft.owner_name,
            document_id: draft.owner_document_id || '',
            share_percent: num(draft.owner_share),
          },
        ]
      : []
    const parts = []
    if (draft.contact_source) {
      parts.push('Origem do contato: ' + draft.contact_source)
    }
    if (draft.source_notes) parts.push(draft.source_notes)
    const notesFromChat = parts.join(' — ')

    const payload = {
      code: code,
      name: name,
      address: (draft.address || '').trim(),
      address_number: (draft.address_number || '').trim(),
      complement: (draft.complement || '').trim(),
      neighborhood: (draft.neighborhood || '').trim(),
      city: city,
      state: state,
      zip_code: (draft.zip_code || '').trim(),
      registry_numbers: (draft.registry_numbers || '').trim(),
      internal_id: (draft.internal_id || '').trim(),
      stage_id: stage.id,
      responsible_name: (draft.responsible_name || auth.getString('name') || '').trim(),
      responsible_id: auth.id,

      total_area: num(draft.total_area),
      usable_area: num(draft.usable_area),
      lots_count: num(draft.lots_count) ? parseInt(num(draft.lots_count), 10) : undefined,
      terrain_shape: (draft.terrain_shape || '').trim(),
      topography: (draft.topography || '').trim(),
      documentation_status: (draft.documentation_status || '').trim(),
      area_features: (draft.area_features || '').trim(),

      total_price: num(draft.price),
      sqm_price:
        num(draft.price) && num(draft.total_area)
          ? num(draft.price) / num(draft.total_area)
          : undefined,
      is_estimated_price: !!draft.price_is_estimated,
      financial_notes: draft.price_note || '',

      owners_data: owner.length ? JSON.stringify(owner) : '',
      main_owner_name: draft.owner_name || '',

      general_notes: [draft.general_notes, notesFromChat].filter(Boolean).join('\n'),
      source: 'Assistente IA',
      ai_conversation_id: (body.conversation_id || '').trim(),
      ai_draft_json: JSON.stringify(draft || {}),
      has_pending_documents: files && files.length > 0 ? false : false,
    }

    // ---- Gravação em transação: terreno + histórico (coleções existentes) ----
    let land = null
    try {
      land = e.app.runInTransaction((tx) => {
        const col = tx.findCollectionByNameOrId('lands')
        const rec = new Record(col)
        for (const k in payload) {
          if (payload[k] !== undefined) rec.set(k, payload[k])
        }
        tx.save(rec)

        const histCol = tx.findCollectionByNameOrId('land_history')
        const h = new Record(histCol)
        h.set('land_id', rec.id)
        h.set('action_type', 'creation')
        h.set(
          'description',
          'Cadastro inicial do terreno "' + name + '" (' + code + ') via Assistente IA',
        )
        h.set('user_id', auth.id)
        h.set('user_name', auth.getString('name') || 'Assistente IA')
        h.set(
          'details_json',
          JSON.stringify({ origin: 'Assistente IA', conversation_id: body.conversation_id || '' }),
        )
        tx.save(h)
        return rec
      })
    } catch (err) {
      return e.json(500, { error: 'Falha ao gravar o terreno: ' + (err.message || err) })
    }

    // ---- Anexa os arquivos da conversa na aba de documentos (coleção existente) ----
    let attached = 0
    let failed = 0
    const attachErrors = []
    if (files && files.length > 0) {
      const docsCol = e.app.findCollectionByNameOrId('land_documents')
      const docMeta = Array.isArray(body.doc_meta) ? body.doc_meta : []
      for (const f of files) {
        const meta = docMeta.find((m) => m.name === f.filename) || {}
        try {
          const docRec = new Record(docsCol)
          docRec.set('land_id', land.id)
          docRec.set('title', (meta.title || f.filename || 'Documento').replace(/\.[^/.]+$/, ''))
          docRec.set('category', meta.category || 'Outros Arquivos')
          docRec.set('notes', 'Enviado via Assistente IA de cadastro')
          docRec.set('uploaded_by_name', auth.getString('name') || 'Assistente IA')
          docRec.set('uploaded_by_id', auth.id)
          docRec.set('file', f)
          e.app.save(docRec)

          const h2 = new Record(e.app.findCollectionByNameOrId('land_history'))
          h2.set('land_id', land.id)
          h2.set('action_type', 'document_add')
          h2.set(
            'description',
            'Novo documento anexado via Assistente IA: "' +
              docRec.getString('title') +
              '" (' +
              docRec.getString('category') +
              ')',
          )
          h2.set('user_id', auth.id)
          h2.set('user_name', auth.getString('name') || 'Assistente IA')
          e.app.save(h2)
          attached++
        } catch (err) {
          failed++
          attachErrors.push((f.filename || 'arquivo') + ': ' + (err.message || 'falha ao salvar'))
        }
      }
    }

    const expanded = {
      ...(land.publicExport ? land.publicExport() : {}),
    }
    expanded.stage_id = stage.id
    expanded.stage = {
      id: stage.id,
      name: stage.getString('name'),
      color: stage.getString('color'),
      order: stage.getInt('order'),
      is_active: true,
    }

    return e.json(200, {
      success: true,
      land: expanded,
      code: code,
      stage_name: stage.getString('name'),
      attached_documents: attached,
      failed_documents: failed,
      attachment_errors: attachErrors,
    })
  },
  $apis.requireAuth(),
)
