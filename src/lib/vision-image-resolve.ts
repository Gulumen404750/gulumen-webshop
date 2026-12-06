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
  if (isVisionFetchableUrl(accessible)) return accessible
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