import { createHash } from 'crypto'
import { gunzipSync } from 'zlib'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { sendMail } from '@/lib/mail'
import { getAdminAlertEmail } from '@/lib/login-alert-email'
import { logger } from '@/lib/logger'
import {
  createVersionedKnowledgeBackup,
  readBackupBytes,
  type BackupKind,
} from '@/lib/gulumen-ai/backup-storage'

export function verifyBackupIntegrity(data: Buffer, expectedSha256: string): boolean {
  const sha = createHash('sha256').update(data).digest('hex')
  return sha === expectedSha256
}

export function restoreTestBackup(data: Buffer): boolean {
  try {
    const json = gunzipSync(data)
    const parsed = JSON.parse(json.toString('utf8')) as { format?: string; entries?: unknown[] }
    return Boolean(parsed.format || parsed.entries)
  } catch {
    return false
  }
}

async function notifyBackupFailure(kind: string, error: string) {
  const to = getAdminAlertEmail()
  if (!to) {
    logger.warn({ kind, error }, 'gulumen ai backup failed; ADMIN_EMAIL missing')
    return
  }
  await sendMail({
    to,
    subject: `[Gulumen] AI mentés sikertelen: ${kind}`,
    text: `Az AI biztonsági mentés (${kind}) nem sikerült.\n\n${error}\n\nEllenőrizd: Admin → AI tárhely.`,
    html: `<p>Az AI biztonsági mentés (<strong>${kind}</strong>) nem sikerült.</p><pre>${error}</pre>`,
  })
}

export async function runGulumenAiBackup(kind: BackupKind) {
  if (!isDbConfigured()) return null
  const run = await prisma.gulumenAiBackupRun.create({
    data: { kind, status: 'running' },
  })
  try {
    const backup = await createVersionedKnowledgeBackup(kind)
    if (!backup) throw new Error('backup_null')
    const bytes = await readBackupBytes(backup.storageKind, backup.storagePath)
    if (!bytes) throw new Error('backup_read_failed')
    const verifiedOk = verifyBackupIntegrity(bytes, backup.sha256)
    const restoreTestOk = restoreTestBackup(bytes)
    await prisma.gulumenAiBackupRun.update({
      where: { id: run.id },
      data: {
        status: verifiedOk && restoreTestOk ? 'success' : 'failed',
        sha256: backup.sha256,
        byteSize: BigInt(backup.byteSize),
        storageKind: backup.storageKind,
        storagePath: backup.storagePath,
        verifiedOk,
        restoreTestOk,
        errorMessage: verifiedOk && restoreTestOk ? null : 'integrity_or_restore_test_failed',
      },
    })
    if (!verifiedOk || !restoreTestOk) {
      await notifyBackupFailure(kind, 'integrity_or_restore_test_failed')
    }
    return { ...backup, verifiedOk, restoreTestOk }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'backup_failed'
    await prisma.gulumenAiBackupRun.update({
      where: { id: run.id },
      data: { status: 'failed', errorMessage: msg },
    })
    await notifyBackupFailure(kind, msg)
    return null
  }
}

export async function runScheduledGulumenAiBackups() {
  const day = new Date().getUTCDay()
  const daily = await runGulumenAiBackup('daily_incremental')
  const weekly = day === 0 ? await runGulumenAiBackup('weekly_full') : null
  return { daily, weekly }
}