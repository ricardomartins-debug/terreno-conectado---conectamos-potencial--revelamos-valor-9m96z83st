/// <reference path="../pb_data/types.d.ts" />
// Migration 0022 — Atualiza as cores das bolinhas/pontos identificadores de TODAS as etapas
// do funil na coleção "stages" (inclusive etapas inativas, como "Estudo Aprofundado").
//
// Paleta rebrand: cada etapa recebe um matiz claramente DISTINTO (não variações de azul/teal/roxo),
// harmônicas com o rebrand atual (#D6CFC0 fundo, #E5E0D5 cards, #1C1C1C cabeçalhos pretos),
// com alta legibilidade sobre o cabeçalho preto e alto contraste entre colunas vizinhas.
//
// Mapeamento por ID (com fallback por nome para resiliência):
// 1. Captação do Terreno (jw7erfbm6oqlgbv)         -> #B4552D (Terracota da marca)
// 2. Validação de Potencial (ba4em5l991gbu3n)      -> #2B6CB0 (Azul Petróleo / Cobalto)
// 3. Apresentação de Parceiros (mvnqu8h8n2vpuba)   -> #2F855A (Verde Oliva / Floresta)
// 4. Pré-Análise Construtor (iyxb7tmabx3x1bz)      -> #D97706 (Âmbar / Mostarda Quente)
// 5. Apresentação Estudo (zomoxmstwz45639)         -> #805AD5 (Roxo Real / Púrpura)
// 6. Agenda Terrenistas x Construtores (ui4xx1iw2c0985l) -> #0D9488 (Teal Profundo)
// 7. Estudo Aprofundado [inativa] (wg6tdb0uwwld86a) -> #8C2442 (Bordeaux / Vinho)
// 8. Negociação (l87pguuj588voqo)                  -> #EA580C (Laranja Queimado / Coral Intenso)
// 9. Negociação / Contrapropostas [inativa] (ao9mfufo9pvfn6d) -> #4F46E5 (Índigo)
// 10. Contrato (Minuta para Análise) (k5t4nfkc6gxoj1u) -> #059669 (Verde Esmeralda)
// 11. Negócio Fechado (j3cufov78m7l7gv)            -> #0284C7 (Azul Céu Cerúleo)

migrate(
  (app) => {
    const stageColorMap = [
      { id: 'jw7erfbm6oqlgbv', name: 'Captação do Terreno', color: '#B4552D' },
      { id: 'ba4em5l991gbu3n', name: 'Validação de Potencial', color: '#2B6CB0' },
      { id: 'mvnqu8h8n2vpuba', name: 'Apresentação de Parceiros', color: '#2F855A' },
      { id: 'iyxb7tmabx3x1bz', name: 'Pré-Análise Construtor', color: '#D97706' },
      { id: 'zomoxmstwz45639', name: 'Apresentação Estudo', color: '#805AD5' },
      { id: 'ui4xx1iw2c0985l', name: 'Agenda Terrenistas x Construtores', color: '#0D9488' },
      { id: 'wg6tdb0uwwld86a', name: 'Estudo Aprofundado', color: '#8C2442' },
      { id: 'l87pguuj588voqo', name: 'Negociação', color: '#EA580C' },
      { id: 'ao9mfufo9pvfn6d', name: 'Negociação / Contrapropostas', color: '#4F46E5' },
      { id: 'k5t4nfkc6gxoj1u', name: 'Contrato (Minuta para Análise)', color: '#059669' },
      { id: 'j3cufov78m7l7gv', name: 'Negócio Fechado', color: '#0284C7' },
    ]

    for (const item of stageColorMap) {
      let record = null
      try {
        record = app.findRecordById('stages', item.id)
      } catch (_) {
        try {
          record = app.findFirstRecordByData('stages', 'name', item.name)
        } catch (__) {
          record = null
        }
      }

      if (record) {
        record.set('color', item.color)
        app.save(record)
      }
    }
  },
  (app) => {
    // Reversão para as cores anteriores
    const prevColorMap = [
      { id: 'jw7erfbm6oqlgbv', name: 'Captação do Terreno', color: '#3B82F6' },
      { id: 'ba4em5l991gbu3n', name: 'Validação de Potencial', color: '#0EA5E9' },
      { id: 'mvnqu8h8n2vpuba', name: 'Apresentação de Parceiros', color: '#6366F1' },
      { id: 'iyxb7tmabx3x1bz', name: 'Pré-Análise Construtor', color: '#8B5CF6' },
      { id: 'zomoxmstwz45639', name: 'Apresentação Estudo', color: '#EC4899' },
      { id: 'ui4xx1iw2c0985l', name: 'Agenda Terrenistas x Construtores', color: '#F59E0B' },
      { id: 'wg6tdb0uwwld86a', name: 'Estudo Aprofundado', color: '#D97706' },
      { id: 'l87pguuj588voqo', name: 'Negociação', color: '#10B981' },
      { id: 'ao9mfufo9pvfn6d', name: 'Negociação / Contrapropostas', color: '#059669' },
      { id: 'k5t4nfkc6gxoj1u', name: 'Contrato (Minuta para Análise)', color: '#14B8A6' },
      { id: 'j3cufov78m7l7gv', name: 'Negócio Fechado', color: '#475569' },
    ]

    for (const item of prevColorMap) {
      let record = null
      try {
        record = app.findRecordById('stages', item.id)
      } catch (_) {
        try {
          record = app.findFirstRecordByData('stages', 'name', item.name)
        } catch (__) {
          record = null
        }
      }

      if (record) {
        record.set('color', item.color)
        app.save(record)
      }
    }
  },
)
