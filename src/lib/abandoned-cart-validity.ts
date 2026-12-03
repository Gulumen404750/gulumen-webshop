export const ABANDONED_CART_VALIDITY_TZ = 'Europe/Budapest'

/** Admin: magyar dátum + idő, Europe/Budapest. */
export function formatAbandonedCartValidityAdmin(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('hu-HU', {
    timeZone: ABANDONED_CART_VALIDITY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Ügyfél e-mail és kosár: magyar hosszú dátum (ugyanabból a pillanatból). */
export function formatAbandonedCartValidityEmailDate(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('hu-HU', {
    timeZone: ABANDONED_CART_VALIDITY_TZ,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}