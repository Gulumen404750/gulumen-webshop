/**
 * Bunny Storage / CDN media URL sanitizer – strips AccessKey query params and blocks
 * credentialed storage.bunnycdn.com URLs from persistence and public responses.
 */
import { isBunnyStorageHost } from '@/lib/cdn'

const ACCESS_KEY_PARAM = 'accesskey'

function tryParseUrl(url: string): URL | null {
  const trimmed = url.trim()
  if (!trimmed) return null
  try {
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return new URL(trimmed, 'https://sanitize.invalid')
    }
    return new URL(trimmed.startsWith('//') ? `https:${trimmed}` : trimmed)
  } catch {
    return null
  }
}

/** True when the URL query contains AccessKey (any casing). */
export function urlContainsAccessKeyQuery(url: string): boolean {
  const parsed = tryParseUrl(url)
  if (parsed) {
    for (const key of parsed.searchParams.keys()) {
      if (key.toLowerCase() === ACCESS_KEY_PARAM) return true
    }
    return false
  }
  return /(?:^|[?&])AccessKey=/i.test(url)
}

/** Direct Bunny Storage host URL that embeds credentials (query AccessKey or userinfo). */
export function isCredentialedBunnyStorageUrl(url: string): boolean {
  const parsed = tryParseUrl(url)
  if (!parsed) {
    return /storage\.bunnycdn\.com/i.test(url) && urlContainsAccessKeyQuery(url)
  }
  if (!isBunnyStorageHost(parsed.hostname)) return false
  if (parsed.username || parsed.password) return true
  for (const key of parsed.searchParams.keys()) {
    if (key.toLowerCase() === ACCESS_KEY_PARAM) return true
  }
  return false
}

/** Remove all AccessKey query parameters (case-insensitive name). */
export function stripAccessKeyFromUrl(url: string): string {
  if (!url || !urlContainsAccessKeyQuery(url)) return url

  const parsed = tryParseUrl(url)
  if (!parsed) {
    return url
      .replace(/([?&])AccessKey=[^&#]*/gi, '$1')
      .replace(/[?&]$/, '')
      .replace(/\?&/, '?')
  }

  for (const key of [...parsed.searchParams.keys()]) {
    if (key.toLowerCase() === ACCESS_KEY_PARAM) parsed.searchParams.delete(key)
  }

  const search = parsed.searchParams.toString()
  const query = search ? `?${search}` : ''
  const hash = parsed.hash

  const trimmed = url.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `${parsed.pathname}${query}${hash}`
  }

  return `${parsed.protocol}//${parsed.host}${parsed.pathname}${query}${hash}`
}

export type SanitizeMediaUrlMode = 'persist' | 'public'

/**
 * Sanitize a single media URL.
 * - Always strips AccessKey from query strings.
 * - persist: drops credentialed storage.bunnycdn.com URLs that still leak after stripping.
 * - public: defense-in-depth output sanitization (same stripping, never emit AccessKey).
 */
export function sanitizeMediaUrl(
  input: string | null | undefined,
  mode: SanitizeMediaUrlMode = 'public'
): string {
  if (input == null) return ''
  let url = String(input).trim()
  if (!url) return ''

  const credentialedStorage = isCredentialedBunnyStorageUrl(url)
  url = stripAccessKeyFromUrl(url)

  if (urlContainsAccessKeyQuery(url)) {
    url = stripAccessKeyFromUrl(url)
  }
  if (urlContainsAccessKeyQuery(url)) return ''

  if (mode === 'persist' && credentialedStorage) {
    const parsed = tryParseUrl(url)
    if (parsed && isBunnyStorageHost(parsed.hostname) && (parsed.username || parsed.password)) {
      return ''
    }
    if (isCredentialedBunnyStorageUrl(url)) return ''
  }

  return url
}

export function sanitizeMediaUrlList(
  urls: (string | null | undefined)[] | null | undefined,
  mode: SanitizeMediaUrlMode
): string[] {
  if (!urls?.length) return []
  return urls.map((u) => sanitizeMediaUrl(u, mode)).filter(Boolean)
}

/** Sanitize nested colorImages (array or record shapes). */
export function sanitizeColorImagesMedia(
  colorImages: unknown,
  mode: SanitizeMediaUrlMode
): unknown {
  if (colorImages == null) return colorImages
  if (Array.isArray(colorImages)) {
    return colorImages.map((v) => {
      if (!v || typeof v !== 'object') return v
      const variant = v as Record<string, unknown>
      const images = Array.isArray(variant.images)
        ? sanitizeMediaUrlList(variant.images as string[], mode)
        : variant.images
      return { ...variant, images }
    })
  }
  if (typeof colorImages === 'object') {
    const out: Record<string, string[]> = {}
    for (const [key, val] of Object.entries(colorImages as Record<string, unknown>)) {
      if (Array.isArray(val)) out[key] = sanitizeMediaUrlList(val as string[], mode)
    }
    return out
  }
  return colorImages
}

export type ProductMediaFields = {
  image?: string | null
  images?: string[] | null
  images360?: string[] | null
  colorImages?: unknown
  modelUrl?: string | null
}

/** Sanitize all product media URL fields (create/update or API output). */
export function sanitizeProductMediaFields<T extends ProductMediaFields>(
  input: T,
  mode: SanitizeMediaUrlMode
): T {
  const out = { ...input }
  if (input.image !== undefined) {
    out.image = sanitizeMediaUrl(input.image, mode)
  }
  if (input.images !== undefined) {
    out.images = sanitizeMediaUrlList(input.images, mode)
  }
  if (input.images360 !== undefined) {
    out.images360 = sanitizeMediaUrlList(input.images360, mode)
  }
  if (input.colorImages !== undefined) {
    out.colorImages = sanitizeColorImagesMedia(input.colorImages, mode)
  }
  if (input.modelUrl !== undefined && input.modelUrl !== null) {
    out.modelUrl = sanitizeMediaUrl(input.modelUrl, mode)
  } else if (input.modelUrl === null) {
    out.modelUrl = null
  }
  return out
}