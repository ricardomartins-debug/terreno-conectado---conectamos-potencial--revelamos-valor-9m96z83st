/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('company')) {
      users.fields.add(new TextField({ name: 'company' }))
    }
    if (!users.fields.getByName('creci')) {
      users.fields.add(new TextField({ name: 'creci' }))
    }
    app.save(users)

    const partners = app.findCollectionByNameOrId('partners')
    if (!partners.fields.getByName('creci')) {
      partners.fields.add(new TextField({ name: 'creci' }))
    }
    if (!partners.fields.getByName('company')) {
      partners.fields.add(new TextField({ name: 'company' }))
    }
    app.save(partners)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('company')) users.fields.removeByName('company')
    if (users.fields.getByName('creci')) users.fields.removeByName('creci')
    app.save(users)

    const partners = app.findCollectionByNameOrId('partners')
    if (partners.fields.getByName('creci')) partners.fields.removeByName('creci')
    if (partners.fields.getByName('company')) partners.fields.removeByName('company')
    app.save(partners)
  },
)
