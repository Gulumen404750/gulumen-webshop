import { getAdminActor } from '@/lib/admin-auth'
import { roleHasPermission, type AdminActor, type AdminPermission } from '@/lib/admin-rbac'

export async function requireAdminPage(
  permission: AdminPermission
): Promise<{ ok: true; actor: AdminActor } | { ok: false }> {
  const actor = await getAdminActor()
  if (!actor) return { ok: false }
  if (!roleHasPermission(actor.role, permission)) return { ok: false }
  return { ok: true, actor }
}
