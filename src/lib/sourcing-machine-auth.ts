import { secureCompare } from '@/lib/secure-compare'

/**
 * Sourcing gép–gép kulcs. Ha SOURCING_MACHINE_KEY be van állítva, csak az fogadható el.
 * Ha nincs, a meglévő ADMIN_API_KEY marad (visszafelé kompatibilis; a kulcsot nem töröljük).
 */
export function sourcingMachineKeyAuthorized(request: Request): boolean {
  const provided = request.headers.get('x-admin-key')
  const machine = process.env.SOURCING_MACHINE_KEY?.trim()
  if (machine) return Boolean(provided && secureCompare(provided, machine))
  const adminKey = process.env.ADMIN_API_KEY?.trim()
  return Boolean(adminKey && provided && secureCompare(provided, adminKey))
}
