/** Canonical public origin used when NEXT_PUBLIC_APP_URL is unset. */
export const PUBLIC_SITE_FALLBACK_URL = 'https://www.gulumen.com'

/** Public site origin without a trailing slash. */
export function getPublicSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  return PUBLIC_SITE_FALLBACK_URL
}

/**
 * Absolute canonical URL for a path.
 * The homepage is the origin without a trailing slash, matching Next metadata.
 */
export function publicCanonicalUrl(pathname: string, baseUrl = getPublicSiteUrl()): string {
  const base = baseUrl.replace(/\/$/, '')
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`
  if (path === '/') return base
  return `${base}${path}`
}
