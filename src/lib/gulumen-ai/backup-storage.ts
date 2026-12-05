import { createHash } from 'crypto'
import { gzipSync } from 'zlib'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { exportRetainableKnowledge } from '@/lib/gulumen-ai/export-knowledge'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { readEnv } from '@/lib/bootstrap-auth-env'

async function uploadBytesToBunny(storagePath: string, body: Buffer, contentType: string): Promise<string> {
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
  if (!res.ok) {
    throw new Error(`bunny_backup_failed_${res.status}`)
  }
  return storagePath
}

export async function createVersionedKnowledgeBackup(): Promise<{
  version: number
  byteSize: number
  storageKind: string
  storagePath: string
} | null> {
  if (!isDbConfigured()) return null
  const payload = await exportRetainableKnowledge()
  if (!payload) return null

  const json = Buffer.from(JSON.stringify(payload), 'utf8')
  const gz = gzipSync(json)
  const sha256 = createHash('sha256').update(gz).digest('hex')

  const last = await prisma.gulumenAiKnowledgeBackup.findFirst({ orderBy: { version: 'desc' } })
  const version = (last?.version ?? 0) + 1
  const filename = `gulumen-ai-knowledge-v${version}-${sha256.slice(0, 12)}.json.gz`

  let storageKind = 'local'
  let storagePath = ''

  const bunnyPrefix = (readEnv('GULUMEN_AI_BACKUP_BUNNY_PREFIX') || 'gulumen-ai-backups').replace(/^\/+|\/+$/g, '')
  if (isBunnyUploadConfigured()) {
    storagePath = `${bunnyPrefix}/${filename}`
    await uploadBytesToBunny(storagePath, gz, 'application/gzip')
    storageKind = 'bunny'
  } else {
    const dir = readEnv('GULUMEN_AI_BACKUP_DIR') || path.join(process.cwd(), 'data', 'gulumen-ai-backups')
    await mkdir(dir, { recursive: true })
    storagePath = path.join(dir, filename)
    await writeFile(storagePath, gz)
    storageKind = 'local_volume'
  }

  await prisma.gulumenAiKnowledgeBackup.create({
    data: {
      version,
      sha256,
      byteSize: BigInt(gz.length),
      storageKind,
      storagePath,
    },
  })

  return { version, byteSize: gz.length, storageKind, storagePath }
}

export async function listKnowledgeBackups(limit = 20) {
  if (!isDbConfigured()) return []
  return prisma.gulumenAiKnowledgeBackup.findMany({
    orderBy: { version: 'desc' },
    take: limit,
  })
}