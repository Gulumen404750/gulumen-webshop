/**
 * Belső útvonal open redirect ellen.
 * Csak saját originű, `/`-rel kezdődő path engedélyezett.
 */
export function safeInternalPath(
  raw: string | null | undefined,
  fallback = '/'
): string {
  if (!raw) return fallback
  let value = raw.trim()
  if (!value) return fallback

  try {
    value = decodeURIComponent(value)
  } catch {
    return fallback
  }

  value = value.trim()
  if (!value.startsWith('/')) return fallback
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (value.includes('\\')) return fallback
  if (value.includes('://')) return fallback
  if (/[\u0000-\u001F\u007F]/.test(value)) return fallback

  try {
    const resolved = new URL(value, 'https://gulumen.invalid')
    if (resolved.origin !== 'https://gulumen.invalid') return fallback
    if (resolved.username || resolved.password) return fallback
    return `${resolved.pathname}${resolved.search}${resolved.hash}` || fallback
  } catch {
    return fallback
  }
}
