import { readEnv } from '@/lib/bootstrap-auth-env'
import { normalizeImageUrl } from '@/lib/product-images'

const PRIVATE_HOST_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\]|::1)/i

function extraAllowedVisionHosts(): string[] {
  const raw = [
    process.env.NEXT_PUBLIC_BUNNY_CDN_HOST,
    process.env.BUNNY_CDN_HOST,
    'gulumen.b-cdn.net',
  ]
  return raw
    .map((h) => h?.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase())
    .filter((h): h is string => Boolean(h))
}

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (!host) return true
  if (PRIVATE_HOST_RE.test(host)) return true
  if (host.endsWith('.local') || host.endsWith('.internal')) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true
  return false
}

export function isAllowedVisionHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (!host || isPrivateOrLocalHostname(host)) return false
  if (host === 'gulumen.com' || host.endsWith('.gulumen.com')) return true
  if (host === 'b-cdn.net' || host.endsWith('.b-cdn.net')) return true
  if (host === 'bunnycdn.com' || host.endsWith('.bunnycdn.com')) return true
  for (const allowed of extraAllowedVisionHosts()) {
    if (host === allowed || host.endsWith(`.${allowed}`)) return true
  }
  try {
    for (const origin of Array.from(appOrigins())) {
      if (new URL(origin).hostname.toLowerCase() === host) return true
    }
  } catch {
    /* */
  }
  return false
}

/** OpenAI csak nyilvános http(s) vagy data: URL-t tud használni – blob/relatív (külső fetch) nem. */
export function isVisionFetchableUrl(url: string): boolean {
  const u = url.trim()
  if (!u.startsWith('http://') && !u.startsWith('https://')) return false
  if (u.startsWith('blob:') || u.startsWith('data:')) return false
  try {
    const parsed = new URL(u)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    return isAllowedVisionHost(parsed.hostname)
  } catch {
    return false
  }
}

export function publicAppOrigin(): string {
  const raw =
    readEnv('NEXT_PUBLIC_APP_URL') ||
    readEnv('NEXTAUTH_URL') ||
    (readEnv('VERCEL_URL') ? `https://${readEnv('VERCEL_URL')}` : '') ||
    'https://www.gulumen.com'
  return raw.replace(/\/$/, '')
}

function appOrigins(): Set<string> {
  const set = new Set<string>()
  for (const raw of [
    readEnv('NEXT_PUBLIC_APP_URL'),
    readEnv('NEXTAUTH_URL'),
    'https://www.gulumen.com',
    'https://gulumen.com',
  ]) {
    if (!raw?.trim()) continue
    try {
      set.add(new URL(raw.trim()).origin)
    } catch {
      /* */
    }
  }
  try {
    set.add(new URL(publicAppOrigin()).origin)
  } catch {
    /* */
  }
  return set
}

/** `/uploads/foo.webp` vagy saját origin alatti uploads útvonal. */
export function uploadsPathnameFromImageRef(url: string): string | null {
  const normalized = normalizeImageUrl(url)
  if (!normalized || normalized.startsWith('blob:') || normalized.startsWith('data:')) return null

  if (normalized.startsWith('/uploads/')) {
    return normalized.split('?')[0]!
  }

  if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
    try {
      const u = new URL(normalized)
      if (appOrigins().has(u.origin) && u.pathname.startsWith('/uploads/')) {
        return u.pathname.split('?')[0]!
      }
    } catch {
      return null
    }
  }
  return null
}

/** Relatív shop CDN útvonal → abszolút URL (külső fetchhez). */
export function toVisionAccessibleImageUrl(url: string): string | null {
  const normalized = normalizeImageUrl(url)
  if (!normalized) return null
  if (normalized.startsWith('blob:') || normalized.startsWith('data:')) return null
  if (normalized.startsWith('http://') || normalized.startsWith('https://')) return normalized
  if (normalized.startsWith('/')) return `${publicAppOrigin()}${normalized}`
  return null
}

export function toVisionAccessibleImageUrls(urls: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of urls) {
    const abs = toVisionAccessibleImageUrl(raw)
    if (!abs || seen.has(abs)) continue
    seen.add(abs)
    out.push(abs)
  }
  return out
}

/** Wizard bemenet: feltöltött szerver URL vagy nyilvános CDN – blob/data tiltva. */
export function isVisionInputImageRef(url: string): boolean {
  const normalized = normalizeImageUrl(url)
  if (!normalized) return false
  if (normalized.startsWith('blob:') || normalized.startsWith('data:')) return false
  if (normalized.startsWith('/uploads/') || normalized.startsWith('/media/')) return true
  if (normalized.startsWith('/')) return false
  return isVisionFetchableUrl(normalized)
}

export function filterVisionInputImageRefs(urls: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of urls) {
    const normalized = normalizeImageUrl(raw)
    if (!isVisionInputImageRef(normalized) || seen.has(normalized)) continue
    seen.add(normalized)
    out.push(normalized)
  }
  return out
}