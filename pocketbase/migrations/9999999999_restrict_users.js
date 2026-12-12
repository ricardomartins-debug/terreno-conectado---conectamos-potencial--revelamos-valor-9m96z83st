/// <reference path="../pb_data/types.d.ts" />
// Migration 9999999999 — Restringe criação, alteração e exclusão de usuários.
// Antes, as regras create/update/delete da coleção users estavam vazias, o que
// permitia a qualquer pessoa criar ou alterar contas pela API. Agora só o acesso mãe
// (is_master = true) passa por essas regras. O superusuário da plataforma continua
// com acesso total pelo próprio PocketBase. A gestão de usuários segue pelos hooks
// /backend/v1/users-admin/*, que operam com privilégio de backend.
migrate((app) => {
  const users = app.findCollectionByNameOrId('_pb_users_auth_')
  users.createRule = '@request.auth.is_master = true'
  users.updateRule = '@request.auth.is_master = true'
  users.deleteRule = '@request.auth.is_master = true'
  app.save(users)
})
