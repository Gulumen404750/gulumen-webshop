import { createHash } from 'crypto'
import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { readEnv } from '@/lib/bootstrap-auth-env'
import { fingerprintImageUrls } from '@/lib/auction-vision-fingerprint'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024

async function uploadBytesToBunny(storagePath: string, body: Buffer, contentType: string) {
  const zone = process.env.BUNNY_STORAGE_ZONE!.trim()
  const apiKey = process.env.BUNNY_STORAGE_API_KEY!.trim()
  const region = (process.env.BUNNY_STORAGE_REGION || '').trim()
  const storageHost = region
    ? `${region.replace(/\.$/, '')}.storage.bunnycdn.com`
    : 'storage.bunnycdn.com'
  const putUrl = `https://${storageHost}/${zone}/${storagePath}`
  const res = await fetch(putUrl, {
    method: 'PUT',
    headers: { AccessKey: apiKey, 'Content-Type': contentType },
    body: new Uint8Array(body),
  })
  if (!res.ok) throw new Error(`bunny_learning_image_${res.status}`)
}

function learningImagePrefix() {
  return (readEnv('GULUMEN_AI_LEARNING_IMAGE_PREFIX') || 'gulumen-ai-learning-images').replace(/^\/+|\/+$/g, '')
}

function localLearningDir() {
  return readEnv('GULUMEN_AI_LEARNING_IMAGE_DIR') || path.join(process.cwd(), 'data', 'gulumen-ai-learning-images')
}

/** Egy fizikai fájl / fingerprint – több tanulási rekord hivatkozhat rá. */
export async function archiveLearningImageFromUrl(
  imageUrl: string,
  opts: { uploaderUserId?: string; consentBasis?: string }
): Promise<{ id: string; fingerprint: string; contentSha256: string } | null> {
  if (!isDbConfigured()) return null
  const url = imageUrl.trim()
  if (!url.startsWith('http')) return null

  const fingerprint = fingerprintImageUrls([url])
  const existing = await prisma.gulumenAiLearningImage.findFirst({
    where: { fingerprint, gdprErasedAt: null },
  })
  if (existing) {
    await prisma.gulumenAiLearningImage.update({
      where: { id: existing.id },
      data: { referenceCount: existing.referenceCount + 1 },
    })
    return { id: existing.id, fingerprint: existing.fingerprint, contentSha256: existing.contentSha256 }
  }

  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) })
  if (!res.ok) return null
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > MAX_IMAGE_BYTES) return null

  const contentSha256 = createHash('sha256').update(buf).digest('hex')
  const byContent = await prisma.gulumenAiLearningImage.findFirst({
    where: { contentSha256, gdprErasedAt: null },
  })
  if (byContent) {
    await prisma.gulumenAiLearningImage.update({
      where: { id: byContent.id },
      data: { referenceCount: byContent.referenceCount + 1 },
    })
    return { id: byContent.id, fingerprint: byContent.fingerprint, contentSha256 }
  }

  const mimeType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg'
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg'
  const filename = `${contentSha256}.${ext}`

  let storageKind = 'local'
  let storagePath = ''
  const prefix = learningImagePrefix()
  if (isBunnyUploadConfigured()) {
    storagePath = `${prefix}/${filename}`
    await uploadBytesToBunny(storagePath, buf, mimeType)
    storageKind = 'bunny'
  } else {
    const dir = localLearningDir()
    await mkdir(dir, { recursive: true })
    storagePath = path.join(dir, filename)
    await writeFile(storagePath, buf)
    storageKind = 'local_volume'
  }

  const row = await prisma.gulumenAiLearningImage.create({
    data: {
      fingerprint,
      contentSha256,
      byteSize: BigInt(buf.length),
      mimeType,
      storageKind,
      storagePath,
      sourceUrl: url,
      consentBasis: opts.consentBasis ?? 'auction_listing_upload',
      uploaderUserId: opts.uploaderUserId ?? null,
    },
  })
  return { id: row.id, fingerprint: row.fingerprint, contentSha256: row.contentSha256 }
}

export async function archiveLearningImagesFromUrls(
  urls: string[],
  opts: { uploaderUserId?: string; consentBasis?: string }
) {
  const out = []
  for (const u of urls.slice(0, 8)) {
    const r = await archiveLearningImageFromUrl(u, opts)
    if (r) out.push(r)
  }
  return out
}

export async function readLearningImageBytes(row: {
  storageKind: string
  storagePath: string
}): Promise<Buffer | null> {
  if (row.storageKind === 'local_volume' || row.storageKind === 'local') {
    try {
      return await readFile(row.storagePath)
    } catch {
      return null
    }
  }
  if (row.storageKind === 'bunny') {
    const zone = process.env.BUNNY_STORAGE_ZONE?.trim()
    const apiKey = process.env.BUNNY_STORAGE_API_KEY?.trim()
    if (!zone || !apiKey) return null
    const region = (process.env.BUNNY_STORAGE_REGION || '').trim()
    const storageHost = region
      ? `${region.replace(/\.$/, '')}.storage.bunnycdn.com`
      : 'storage.bunnycdn.com'
    const url = `https://${storageHost}/${zone}/${row.storagePath}`
    const res = await fetch(url, { headers: { AccessKey: apiKey } })
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  }
  return null
}

function imageUrlsFromMetadata(metadata: unknown): string[] {
  const meta = (metadata ?? {}) as { imageUrls?: unknown }
  if (!Array.isArray(meta.imageUrls)) return []
  return meta.imageUrls.filter((u): u is string => typeof u === 'string' && u.trim().startsWith('http'))
}

/** Tanulási rekordhoz kötött képek archiválása (dedupe) – listing törlése után is megmaradnak. */
export async function ensureLearningImagesArchivedForEntry(
  entryId: string,
  opts?: { uploaderUserId?: string; consentBasis?: string }
) {
  if (!isDbConfigured()) return []
  const entry = await prisma.gulumenAiKnowledgeEntry.findUnique({
    where: { id: entryId },
    select: { metadata: true, createdByUserId: true },
  })
  if (!entry) return []
  const meta = (entry.metadata ?? {}) as { learningImageIds?: string[]; consentBasis?: string }
  if (Array.isArray(meta.learningImageIds) && meta.learningImageIds.length > 0) return meta.learningImageIds

  const urls = imageUrlsFromMetadata(entry.metadata)
  if (!urls.length) return []

  const archived = await archiveLearningImagesFromUrls(urls, {
    uploaderUserId: opts?.uploaderUserId ?? entry.createdByUserId ?? undefined,
    consentBasis: opts?.consentBasis ?? meta.consentBasis ?? 'seller_correction_learning',
  })
  const ids = archived.map((a) => a.id)
  if (!ids.length) return []

  await prisma.gulumenAiKnowledgeEntry.update({
    where: { id: entryId },
    data: {
      metadata: {
        ...((entry.metadata ?? {}) as object),
        learningImageIds: ids,
        consentBasis: opts?.consentBasis ?? meta.consentBasis ?? 'seller_correction_learning',
      },
    },
  })
  return ids
}

/** GDPR / jogos törlés – tanulási tárban is. */
export async function applyLearningDataErasureForUser(userId: string) {
  if (!isDbConfigured()) return { images: 0, entries: 0 }
  const now = new Date()
  const images = await prisma.gulumenAiLearningImage.updateMany({
    where: { uploaderUserId: userId, gdprErasedAt: null },
    data: { gdprErasedAt: now },
  })
  const entries = await prisma.gulumenAiKnowledgeEntry.updateMany({
    where: { createdByUserId: userId, status: { in: ['pending_review', 'approved'] } },
    data: { status: 'archived' },
  })
  return { images: images.count, entries: entries.count }
}