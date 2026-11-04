// pocketbase/hooks/geo-map.pb.js
// Regras de carteira e permissões do Mapa de Terrenos (Fase 1).
// OBSERVAÇÃO CRÍTICA DE ESCOPO: toda lógica fica inline nos callbacks (JSVM não
// preserva funções/variáveis top-level — helpers dão ReferenceError em runtime) e
// o superusuário da plataforma é sempre liberado via hasSuperuserAuth(), senão o
// deploy do hook é revertido.

// 1. Listagem: parceiro vê apenas geometrias/arquivos da própria carteira
onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro' || auth.hasSuperuserAuth()) {
    return e.next()
  }
  let allowedIds = []
  try {
    let partnerRec = null
    try {
      partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
    } catch (_) {
      partnerRec = null
    }
    if (partnerRec && partnerRec.getBool('is_active')) {
      let allowedLandIds = []
      let allowedStages = []
      try {
        const rawLands = partnerRec.getString('allowed_land_ids')
        if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
      } catch (_) {}
      try {
        const rawStages = partnerRec.getString('allowed_stages')
        if (rawStages) allowedStages = JSON.parse(rawStages) || []
      } catch (_) {}
      const effectiveSet = {}
      for (let i = 0; i < allowedLandIds.length; i++) {
        if (allowedLandIds[i]) effectiveSet[allowedLandIds[i]] = true
      }
      if (allowedStages.length > 0) {
        try {
          const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
          const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
          for (let j = 0; j < stageLands.length; j++) {
            effectiveSet[stageLands[j].id] = true
          }
        } catch (_) {}
      }
      allowedIds = Object.keys(effectiveSet)
    }
  } catch (_) {}
  const condition = allowedIds.length
    ? '(' + allowedIds.map((id) => `land_id = "${id}"`).join(' || ') + ')'
    : 'id = "__none__"'
  if (e.rowFilter && e.rowFilter.trim() !== '') {
    e.rowFilter = `(${e.rowFilter}) && ${condition}`
  } else {
    e.rowFilter = condition
  }
  return e.next()
}, 'geo_features')

onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro' || auth.hasSuperuserAuth()) {
    return e.next()
  }
  let allowedIds = []
  try {
    let partnerRec = null
    try {
      partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
    } catch (_) {
      partnerRec = null
    }
    if (partnerRec && partnerRec.getBool('is_active')) {
      let allowedLandIds = []
      let allowedStages = []
      try {
        const rawLands = partnerRec.getString('allowed_land_ids')
        if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
      } catch (_) {}
      try {
        const rawStages = partnerRec.getString('allowed_stages')
        if (rawStages) allowedStages = JSON.parse(rawStages) || []
      } catch (_) {}
      const effectiveSet = {}
      for (let i = 0; i < allowedLandIds.length; i++) {
        if (allowedLandIds[i]) effectiveSet[allowedLandIds[i]] = true
      }
      if (allowedStages.length > 0) {
        try {
          const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
          const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
          for (let j = 0; j < stageLands.length; j++) {
            effectiveSet[stageLands[j].id] = true
          }
        } catch (_) {}
      }
      allowedIds = Object.keys(effectiveSet)
    }
  } catch (_) {}
  const condition = allowedIds.length
    ? '(' + allowedIds.map((id) => `land_id = "${id}"`).join(' || ') + ')'
    : 'id = "__none__"'
  if (e.rowFilter && e.rowFilter.trim() !== '') {
    e.rowFilter = `(${e.rowFilter}) && ${condition}`
  } else {
    e.rowFilter = condition
  }
  return e.next()
}, 'geo_files')

// 2. Visualização direta: bloqueia geometria/arquivo fora da carteira do parceiro
onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro' || auth.hasSuperuserAuth()) {
    return e.next()
  }
  let allowedIds = []
  try {
    let partnerRec = null
    try {
      partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
    } catch (_) {
      partnerRec = null
    }
    if (partnerRec && partnerRec.getBool('is_active')) {
      let allowedLandIds = []
      let allowedStages = []
      try {
        const rawLands = partnerRec.getString('allowed_land_ids')
        if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
      } catch (_) {}
      try {
        const rawStages = partnerRec.getString('allowed_stages')
        if (rawStages) allowedStages = JSON.parse(rawStages) || []
      } catch (_) {}
      const effectiveSet = {}
      for (let i = 0; i < allowedLandIds.length; i++) {
        if (allowedLandIds[i]) effectiveSet[allowedLandIds[i]] = true
      }
      if (allowedStages.length > 0) {
        try {
          const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
          const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
          for (let j = 0; j < stageLands.length; j++) {
            effectiveSet[stageLands[j].id] = true
          }
        } catch (_) {}
      }
      allowedIds = Object.keys(effectiveSet)
    }
  } catch (_) {}
  const landId = e.record.getString('land_id')
  if (!landId || allowedIds.indexOf(landId) === -1) {
    throw new ForbiddenError('Elemento do mapa não liberado para seu perfil de parceiro.')
  }
  return e.next()
}, 'geo_features')

onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth || auth.getString('role') !== 'parceiro' || auth.hasSuperuserAuth()) {
    return e.next()
  }
  let allowedIds = []
  try {
    let partnerRec = null
    try {
      partnerRec = e.app.findFirstRecordByData('partners', 'user_id', auth.id)
    } catch (_) {
      partnerRec = null
    }
    if (partnerRec && partnerRec.getBool('is_active')) {
      let allowedLandIds = []
      let allowedStages = []
      try {
        const rawLands = partnerRec.getString('allowed_land_ids')
        if (rawLands) allowedLandIds = JSON.parse(rawLands) || []
      } catch (_) {}
      try {
        const rawStages = partnerRec.getString('allowed_stages')
        if (rawStages) allowedStages = JSON.parse(rawStages) || []
      } catch (_) {}
      const effectiveSet = {}
      for (let i = 0; i < allowedLandIds.length; i++) {
        if (allowedLandIds[i]) effectiveSet[allowedLandIds[i]] = true
      }
      if (allowedStages.length > 0) {
        try {
          const stageFilters = allowedStages.map((s) => `stage_id = "${s}"`).join(' || ')
          const stageLands = e.app.findRecordsByFilter('lands', stageFilters, '', 500, 0)
          for (let j = 0; j < stageLands.length; j++) {
            effectiveSet[stageLands[j].id] = true
          }
        } catch (_) {}
      }
      allowedIds = Object.keys(effectiveSet)
    }
  } catch (_) {}
  const landId = e.record.getString('land_id')
  if (!landId || allowedIds.indexOf(landId) === -1) {
    throw new ForbiddenError('Arquivo do mapa não liberado para seu perfil de parceiro.')
  }
  return e.next()
}, 'geo_files')

// 3. Criação: parceiro e "Visualizador" (consulta) NUNCA salvam nada no mapa.
// As API rules da migration já restringem; aqui garantimos no nível de hook,
// cobrindo também qualquer role novo que não esteja nas regras SQL.
onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para salvar elementos no mapa.')
  }
  return e.next()
}, 'geo_features')

onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para importar arquivos no mapa.')
  }
  return e.next()
}, 'geo_files')

// 4. Atualização: mesmas restrições da criação
onRecordUpdateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para editar elementos do mapa.')
  }
  return e.next()
}, 'geo_features')

onRecordUpdateRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para editar arquivos do mapa.')
  }
  return e.next()
}, 'geo_files')

// 5. Exclusão: mesmas restrições da criação
onRecordDeleteRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para excluir elementos do mapa.')
  }
  return e.next()
}, 'geo_features')

onRecordDeleteRequest((e) => {
  const auth = e.auth
  if (!auth || auth.hasSuperuserAuth()) {
    return e.next()
  }
  const role = auth.getString('role')
  if (role === 'parceiro' || role === 'consulta') {
    throw new ForbiddenError('Seu perfil não tem permissão para excluir arquivos do mapa.')
  }
  return e.next()
}, 'geo_files')
