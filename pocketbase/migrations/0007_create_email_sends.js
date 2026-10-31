migrate(
  (app) => {
    const lands = app.findCollectionByNameOrId('lands')

    const emailSendsCol = new Collection({
      name: 'email_sends',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.role != 'parceiro'",
      viewRule: "@request.auth.id != '' && @request.auth.role != 'parceiro'",
      createRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gestor')",
      updateRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gestor')",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        {
          name: 'land_id',
          type: 'relation',
          collectionId: lands.id,
          cascadeDelete: false,
          maxSelect: 1,
          required: true,
        },
        { name: 'land_code', type: 'text', required: true },
        { name: 'land_name', type: 'text', required: true },
        { name: 'recipients', type: 'json', required: true }, // ["a@b.com", ...]
        { name: 'cc', type: 'json' }, // ["c@d.com"]
        { name: 'bcc', type: 'json' }, // ["e@f.com"]
        { name: 'recipient_name', type: 'text' },
        { name: 'subject', type: 'text', required: true },
        { name: 'message_notes', type: 'text' },
        { name: 'sent_by_id', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'sent_by_name', type: 'text', required: true },
        { name: 'sent_by_email', type: 'text' },
        { name: 'attached_docs', type: 'json' }, // [{ id, title, category, filename, size_bytes }]
        { name: 'attachments_count', type: 'number' },
        { name: 'attachments_size_bytes', type: 'number' },
        {
          name: 'status',
          type: 'select',
          values: ['enviado', 'falha', 'pendente'],
          maxSelect: 1,
          required: true,
        },
        { name: 'provider_message_id', type: 'text' },
        { name: 'error_message', type: 'text' },
        { name: 'metadata', type: 'json' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_email_sends_land ON email_sends (land_id, created DESC)',
        'CREATE INDEX idx_email_sends_status ON email_sends (status)',
        'CREATE INDEX idx_email_sends_created ON email_sends (created DESC)',
      ],
    })
    app.save(emailSendsCol)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('email_sends')
      app.delete(col)
    } catch (_) {}
  },
)
