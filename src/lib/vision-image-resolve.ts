import { readFile } from 'fs/promises'
import path from 'path'
import { legacyUploadPathToCdnUrl } from '@/lib/cdn'
import { UPLOAD_DIR } from '@/lib/image-optimize'
import {
  isVisionFetchableUrl,
  toVisionAccessibleImageUrl,
  uploadsPathnameFromImageRef,
} from '@/lib/vision-image-urls'

const EXT_MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
}

const VISION_FETCH_MAX_BYTES = 4_500_000
const VISION_FETCH_TIMEOUT_MS = 20_000

/** Nyilvános CDN – szerverről beolvassuk, OpenAI nem függ külső hotlinktől. */
async function fetchHttpsImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const parsed = new URL(url)
    const { isAllowedVisionHost } = await import('@/lib/vision-image-urls')
    if (!isAllowedVisionHost(parsed.hostname)) return null
    const res = await fetch(url, {
      signal: AbortSignal.timeout(VISION_FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'GulumenAuctionVision/1.0 (+https://www.gulumen.com)' },
      redirect: 'manual',
    })
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) return null
      const next = new URL(location, url)
      if (!isAllowedVisionHost(next.hostname)) return null
      return fetchHttpsImageAsDataUrl(next.toString())
    }
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length === 0 || buf.length > VISION_FETCH_MAX_BYTES) return null
    const ct =
      res.headers.get('content-type')?.split(';')[0]?.trim() ||
      EXT_MIME[path.extname(new URL(url).pathname).toLowerCase()] ||
      'image/jpeg'
    if (!ct.startsWith('image/')) return null
    return `data:${ct};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

async function readLocalUploadAsDataUrl(uploadPathname: string): Promise<string | null> {
  const base = path.basename(uploadPathname)
  if (!base || base.includes('..')) return null
  const filepath = path.join(process.cwd(), UPLOAD_DIR, base)
  try {
    const buf = await readFile(filepath)
    const ext = path.extname(base).toLowerCase()
    const mime = EXT_MIME[ext] ?? 'image/webp'
    return `data:${mime};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

/**
 * OpenAI vision: lokális /uploads fájl → base64 (OpenAI nem éri el a nem perzisztens Railway disket),
 * nyilvános CDN/https URL változatlanul.
 */
export async function resolveVisionImageForOpenAi(rawUrl: string): Promise<string | null> {
  const uploadsPath = uploadsPathnameFromImageRef(rawUrl)
  if (uploadsPath) {
    const dataUrl = await readLocalUploadAsDataUrl(uploadsPath)
    if (dataUrl) return dataUrl
    const cdnUrl = legacyUploadPathToCdnUrl(uploadsPath)
    if (cdnUrl && isVisionFetchableUrl(cdnUrl)) return cdnUrl
  }

  const accessible = toVisionAccessibleImageUrl(rawUrl)
  if (!accessible) return null
  if (isVisionFetchableUrl(accessible)) {
    const embedded = await fetchHttpsImageAsDataUrl(accessible)
    if (embedded) return embedded
    return accessible
  }
  return null
}

export async function resolveVisionImagesForOpenAi(urls: string[]): Promise<string[]> {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of urls) {
    const resolved = await resolveVisionImageForOpenAi(raw)
    if (!resolved || seen.has(resolved)) continue
    seen.add(resolved)
    out.push(resolved)
  }
  return out
}