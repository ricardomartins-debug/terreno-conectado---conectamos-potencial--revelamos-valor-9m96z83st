// 0018 — Proteção de downloads de anexos + whitelist de upload
//
// Dois objetivos:
//  1. Tornar os arquivos de 'land_documents' (documentos de terrenos) e
//     'geo_files' (KML/KMZ/GeoJSON) PRIVADOS: a URL direta deixa de servir o
//     arquivo sem autenticação (campo file com protected = true). O download
//     passa a exigir token (usuário autenticado no app; parceiro continua
//     sujeito às regras granulares de carteira já aplicadas em partners.pb.js).
//  2. Whitelist de tipos e limite de tamanho no upload (coerente com o
//     produto): PDF, imagens JPG/PNG/WEBP, Office (DOC/DOCX, XLS/XLSX,
//     PPT/PPTX), CSV/TXT e arquivos geográficos (KML/KMZ/GeoJSON), até 50 MB.
//     Executáveis e tipos não listados passam a ser recusados pelo storage.
//
// Idempotente: reaplica os mesmos valores; down restaura o estado anterior
// (arquivo público, sem whitelist / whitelist original da 0014) para
// reversibilidade.
//
// NOTA de implementação: em pb_hooks/migrations a lista de campos da coleção
// é um tipo nativo (não array JS) — sempre localizar o campo com
// fields.getByName('file'), nunca iterando coll.fields como array.

const MIME_WHITELIST = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  'text/plain',
  'application/vnd.google-earth.kml+xml',
  'application/vnd.google-earth.kmz',
  'application/geo+json',
  'application/json',
]

migrate(
  (app) => {
    const names = ['land_documents', 'geo_files']
    for (let i = 0; i < names.length; i++) {
      const coll = app.findCollectionByNameOrId(names[i])
      const fileField = coll.fields.getByName('file')
      if (!fileField) {
        throw new Error('Campo file não encontrado na coleção ' + names[i])
      }
      fileField.protected = true
      fileField.maxSize = 52428800 // 50 MB
      fileField.mimeTypes = MIME_WHITELIST
      app.save(coll)
    }
  },
  (app) => {
    // Down: volta ao estado anterior (arquivos públicos, whitelist original).
    const previous = {
      land_documents: { maxSize: 52428800, mimeTypes: [] },
      geo_files: {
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
    }
    const names = ['land_documents', 'geo_files']
    for (let i = 0; i < names.length; i++) {
      const coll = app.findCollectionByNameOrId(names[i])
      const fileField = coll.fields.getByName('file')
      if (!fileField) continue
      fileField.protected = false
      fileField.maxSize = previous[names[i]].maxSize
      fileField.mimeTypes = previous[names[i]].mimeTypes
      app.save(coll)
    }
  },
)
