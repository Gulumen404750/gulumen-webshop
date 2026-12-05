import { createHash } from 'crypto'
import { mkdir, writeFile, readFile } from 'fs/promises'
import path from 'path'
import { gzipSync } from 'zlib'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { exportRetainableKnowledge } from '@/lib/gulumen-ai/export-knowledge'
import { getChatSettingsFromDb } from '@/lib/chat-settings'
import { SYSTEM_PROMPT_REVISION } from '@/lib/gulumen-cx-handbook'
import { ensureAuctionTaxonomySeeded } from '@/lib/auction-taxonomy-service'
import { readLearningImageBytes } from '@/lib/gulumen-ai/learning-image-store'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'

const PART_TARGET_BYTES = 4 * 1024 * 1024

function exportBaseDir() {
  return path.join(process.cwd(), 'data', 'gulumen-ai-exports')
}

export async function buildQuickExport() {
  const base = await exportRetainableKnowledge()
  const [categories, brands, settings] = await Promise.all([
    prisma.auctionCategoryNode.findMany({ select: { id: true, slug: true, labelHu: true, parentId: true, sizeProfile: true } }),
    prisma.auctionBrand.findMany({ select: { name: true } }),
    getChatSettingsFromDb(),
  ])
  return {
    ...base,
    exportKind: 'quick',
    productCatalog: { categories, brands: brands.map((b) => b.name) },
    assistant: {
      systemPromptRevision: SYSTEM_PROMPT_REVISION,
      systemPrompt: settings.systemPrompt,
      openaiModel: settings.openaiModel,
      embeddingRegenerateNote:
        'Embeddingek exportálva chunkokban – más modellhez újragenerálhatók (GULUMEN_AI_EMBED_MODEL).',
    },
    learningLogsOnly: true,
    imagePolicy: 'references_and_learning_store_ids_only',
  }
}

function buildJsonlLines(
  entries: Array<{
    kind: string
    status: string
    source: string
    title: string | null
    body: string
    metadata: unknown
  }>
) {
  const lines: string[] = []
  for (const e of entries) {
    const meta = (e.metadata ?? {}) as Record<string, unknown>
    lines.push(
      JSON.stringify({
        type: e.kind,
        status: e.status,
        source: e.source,
        title: e.title,
        body: e.body,
        rights: {
          consentBasis: meta.consentBasis ?? 'platform_terms',
          retainable: e.status === KNOWLEDGE_STATUS.approved || e.status === 'pending_review',
        },
        aiSuggestion: meta.aiSuggestion,
        finalFields: meta.finalFields,
        diffs: meta.diffs,
        imageFingerprint: meta.imageFingerprint,
        learningImageIds: meta.learningImageIds,
      })
    )
  }
  return lines
}

export async function createFullExportJob(): Promise<{ jobId: string; totalParts: number } | null> {
  if (!isDbConfigured()) return null
  await ensureAuctionTaxonomySeeded()

  const jobId = createHash('sha256').update(`${Date.now()}-${Math.random()}`).digest('hex').slice(0, 24)
  const dir = path.join(exportBaseDir(), jobId)
  await mkdir(dir, { recursive: true })

  const base = await buildQuickExport()
  const images = await prisma.gulumenAiLearningImage.findMany({
    where: { gdprErasedAt: null },
    orderBy: { createdAt: 'asc' },
  })

  const manifest = {
    format: 'gulumen-ai-full-export-v1',
    offlineCapable: true,
    jobId,
    parts: [] as Array<{ index: number; name: string; sha256: string; byteSize: number }>,
    imageCount: images.length,
    checksumAlgorithm: 'sha256',
  }

  let partIndex = 0
  async function writePart(name: string, payload: Buffer) {
    const gz = gzipSync(payload)
    const sha256 = createHash('sha256').update(gz).digest('hex')
    const filename = `part-${String(partIndex).padStart(4, '0')}-${name}.json.gz`
    const full = path.join(dir, filename)
    await writeFile(full, gz)
    manifest.parts.push({ index: partIndex, name: filename, sha256, byteSize: gz.length })
    partIndex++
  }

  await writePart('manifest', Buffer.from(JSON.stringify({ ...base, manifestPreview: true }), 'utf8'))

  const jsonl = buildJsonlLines(base?.entries ?? [])
  let chunk: string[] = []
  let chunkBytes = 0
  for (const line of jsonl) {
    const b = line.length + 1
    if (chunkBytes + b > PART_TARGET_BYTES && chunk.length) {
      await writePart('training-jsonl', Buffer.from(chunk.join('\n') + '\n', 'utf8'))
      chunk = []
      chunkBytes = 0
    }
    chunk.push(line)
    chunkBytes += b
  }
  if (chunk.length) await writePart('training-jsonl', Buffer.from(chunk.join('\n') + '\n', 'utf8'))

  for (const img of images) {
    const bytes = await readLearningImageBytes(img)
    if (!bytes) continue
    const meta = {
      fingerprint: img.fingerprint,
      contentSha256: img.contentSha256,
      mimeType: img.mimeType,
      consentBasis: img.consentBasis,
      uploaderUserId: img.uploaderUserId,
      sourceUrl: img.sourceUrl,
    }
    const bundle = { meta, dataBase64: bytes.toString('base64') }
    const raw = Buffer.from(JSON.stringify(bundle), 'utf8')
    if (raw.length > PART_TARGET_BYTES) continue
    await writePart(`image-${img.contentSha256.slice(0, 12)}`, raw)
  }

  await writePart('manifest-final', Buffer.from(JSON.stringify(manifest), 'utf8'))

  const job = await prisma.gulumenAiExportJob.create({
    data: {
      id: jobId,
      kind: 'full',
      status: 'ready',
      totalParts: manifest.parts.length,
      completedParts: manifest.parts.length,
      manifest: manifest as object,
      storageDir: dir,
    },
  })
  return { jobId: job.id, totalParts: job.totalParts }
}

export async function getExportJobPart(jobId: string, partIndex: number) {
  const job = await prisma.gulumenAiExportJob.findUnique({ where: { id: jobId } })
  if (!job || job.status !== 'ready') return null
  const manifest = job.manifest as { parts?: Array<{ index: number; name: string }> }
  const part = manifest.parts?.find((p) => p.index === partIndex)
  if (!part) return null
  const buf = await readFile(path.join(job.storageDir, part.name))
  return { filename: part.name, data: buf }
}

export async function listExportJobs(limit = 10) {
  return prisma.gulumenAiExportJob.findMany({ orderBy: { createdAt: 'desc' }, take: limit })
}