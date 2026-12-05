import { readEnv } from '@/lib/bootstrap-auth-env'
import { normalizeImageUrl } from '@/lib/product-images'

/** OpenAI csak nyilvános http(s) URL-t tud letölteni – blob/data/relatív URL nem megfelelő. */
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
    readEnv('VERCEL_URL')?.replace(/^/, 'https://') ||
    'https://www.gulumen.com'
  return raw.replace(/\/$/, '')
}

/** Relatív shop CDN útvonal → abszolút URL a vision modell számára. */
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