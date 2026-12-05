import { createHash } from 'crypto'
import { gzipSync } from 'zlib'
import { mkdir, writeFile, readFile } from 'fs/promises'
import path from 'path'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { exportRetainableKnowledge } from '@/lib/gulumen-ai/export-knowledge'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { readEnv } from '@/lib/bootstrap-auth-env'

export type BackupKind = 'daily_incremental' | 'weekly_full'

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

export async function readBackupBytes(storageKind: string, storagePath: string): Promise<Buffer | null> {
  if (storageKind === 'bunny') {
    const zone = process.env.BUNNY_STORAGE_ZONE?.trim()
    const apiKey = process.env.BUNNY_STORAGE_API_KEY?.trim()
    if (!zone || !apiKey) return null
    const region = (process.env.BUNNY_STORAGE_REGION || '').trim()
    const storageHost = region
      ? `${region.replace(/\.$/, '')}.storage.bunnycdn.com`
      : 'storage.bunnycdn.com'
    const url = `https://${storageHost}/${zone}/${storagePath}`
    const res = await fetch(url, { headers: { AccessKey: apiKey } })
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  }
  try {
    return await readFile(storagePath)
  } catch {
    return null
  }
}

async function buildBackupPayload(kind: BackupKind) {
  const base = await exportRetainableKnowledge()
  if (!base) return null
  if (kind === 'weekly_full') {
    return {
      ...base,
      backupKind: kind,
      includes: 'full_retainable_knowledge_and_logs',
    }
  }
  const last = await prisma.gulumenAiKnowledgeBackup.findFirst({
    where: { backupKind: 'daily_incremental' },
    orderBy: { createdAt: 'desc' },
  })
  const since = last?.createdAt ?? new Date(0)
  const changedEntries = base.entries.filter((e) => new Date(e.updatedAt) > since)
  const changedIds = new Set(changedEntries.map((e) => e.id))
  const changedChunks = base.chunks.filter((c) => changedIds.has(c.entryId))
  return {
    exportedAt: base.exportedAt,
    format: 'gulumen-ai-incremental-v1',
    backupKind: kind,
    since: since.toISOString(),
    entries: changedEntries,
    chunks: changedChunks,
    logs: base.logs.slice(-500),
  }
}

export async function createVersionedKnowledgeBackup(kind: BackupKind = 'weekly_full'): Promise<{
  version: number
  byteSize: number
  storageKind: string
  storagePath: string
  sha256: string
} | null> {
  if (!isDbConfigured()) return null
  const payload = await buildBackupPayload(kind)
  if (!payload) return null

  const json = Buffer.from(JSON.stringify(payload), 'utf8')
  const gz = gzipSync(json)
  const sha256 = createHash('sha256').update(gz).digest('hex')

  const last = await prisma.gulumenAiKnowledgeBackup.findFirst({ orderBy: { version: 'desc' } })
  const version = (last?.version ?? 0) + 1
  const filename = `gulumen-ai-${kind}-v${version}-${sha256.slice(0, 12)}.json.gz`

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
      backupKind: kind,
      sha256,
      byteSize: BigInt(gz.length),
      storageKind,
      storagePath,
    },
  })

  return { version, byteSize: gz.length, storageKind, storagePath, sha256 }
}

export async function listKnowledgeBackups(limit = 20) {
  if (!isDbConfigured()) return []
  return prisma.gulumenAiKnowledgeBackup.findMany({
    orderBy: { version: 'desc' },
    take: limit,
  })
}