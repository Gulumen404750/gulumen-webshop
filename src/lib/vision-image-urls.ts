import { readEnv } from '@/lib/bootstrap-auth-env'
import { normalizeImageUrl } from '@/lib/product-images'

/** OpenAI csak nyilvános http(s) vagy data: URL-t tud használni – blob/relatív (külső fetch) nem. */
export function isVisionFetchableUrl(url: string): boolean {
  const u = url.trim()
  if (!u.startsWith('http://') && !u.startsWith('https://')) return false
  if (u.startsWith('blob:') || u.startsWith('data:')) return false
  return true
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
  if (normalized.startsWith('/')) return true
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