-- Add AI_CHAT module permission to all roles that should have access

-- Get all roles and add AI_CHAT permission with appropriate access levels
INSERT INTO "permissions" ("role_id", "module", "can_view", "can_create", "can_edit", "can_delete", "can_archive", "can_export", "can_assign", "can_approve", "created_at")
SELECT 
  r.id,
  'AI_CHAT' as module,
  true as can_view,  -- All roles can view/access AI Chat
  true as can_create,  -- All roles can create conversations
  true as can_edit,  -- All roles can edit their conversations
  true as can_delete,  -- All roles can delete their conversations
  false as can_archive,
  true as can_export,  -- All roles can export conversation data
  true as can_assign,
  false as can_approve,
  NOW() as created_at
FROM "roles" r
WHERE NOT EXISTS (
  SELECT 1 FROM "permissions" p 
  WHERE p.role_id = r.id AND p.module = 'AI_CHAT'
);

-- Create index for quick lookups
CREATE INDEX IF NOT EXISTS "idx_permissions_module" ON "permissions"("module");
