/// <reference path="../pb_data/types.d.ts" />
// 0023_partner_multiple_contacts.js
// Adiciona o campo contacts_data (json) na coleção partners e realiza backfill
// idempotente migrando contact_name, phone, whatsapp, email para o 1º contato da lista.
migrate(
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')

    if (!partners.fields.getByName('contacts_data')) {
      partners.fields.add(new JSONField({ name: 'contacts_data' }))
      app.save(partners)
    }

    // Backfill idempotente dos contatos existentes
    try {
      const records = app.findRecordsByFilter('partners', '1 = 1', '', 1000, 0)
      for (let i = 0; i < records.length; i++) {
        const rec = records[i]
        const rawContacts = rec.get('contacts_data')
        let hasContacts = false

        if (Array.isArray(rawContacts) && rawContacts.length > 0) {
          hasContacts = true
        } else if (typeof rawContacts === 'string' && rawContacts.trim()) {
          try {
            const parsed = JSON.parse(rawContacts)
            if (Array.isArray(parsed) && parsed.length > 0) {
              hasContacts = true
            }
          } catch (_) {}
        }

        if (!hasContacts) {
          const contactName = (rec.getString('contact_name') || '').trim()
          const phone = (rec.getString('phone') || '').trim()
          const whatsapp = (rec.getString('whatsapp') || '').trim()
          const email = (rec.getString('email') || '').trim()

          if (contactName || phone || email || whatsapp) {
            const initialContact = {
              id: 'c_init_' + rec.id,
              name: contactName,
              phone: phone || whatsapp,
              email: email,
              role: '',
            }
            rec.set('contacts_data', JSON.stringify([initialContact]))
            app.save(rec)
          } else {
            rec.set('contacts_data', JSON.stringify([]))
            app.save(rec)
          }
        }
      }
    } catch (err) {
      console.warn('Aviso durante backfill de contatos:', err)
    }
  },
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')
    if (partners.fields.getByName('contacts_data')) {
      partners.fields.removeByName('contacts_data')
      app.save(partners)
    }
  },
)
