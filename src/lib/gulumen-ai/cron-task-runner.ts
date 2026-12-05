import { sendMail } from '@/lib/mail'
import { getAdminAlertEmail } from '@/lib/login-alert-email'
import { logger } from '@/lib/logger'
import { prisma, isDbConfigured } from '@/lib/prisma'

const DEFAULT_ATTEMPTS = 3
const BACKOFF_MS = [0, 5_000, 15_000]

export type CronTaskResult<T> = {
  ok: boolean
  attempts: number
  result?: T
  error?: string
}

async function logCronFailure(task: string, error: string, attempts: number) {
  if (!isDbConfigured()) return
  try {
    await prisma.gulumenAiLearningLog.create({
      data: {
        action: 'cron_task_failed',
        note: task,
        snapshot: { error, attempts, at: new Date().toISOString() },
      },
    })
  } catch {
    /* best effort */
  }
}

async function notifyCronFailure(task: string, error: string, attempts: number) {
  const to = getAdminAlertEmail()
  if (!to) {
    logger.warn({ task, error, attempts }, 'cron task failed; ADMIN_EMAIL missing')
    return
  }
  await sendMail({
    to,
    subject: `[Gulumen] AI cron sikertelen: ${task}`,
    text: `A(z) ${task} cron feladat ${attempts} próbálkozás után sem sikerült.\n\n${error}\n\nEllenőrizd: Admin → Gulumen AI → Üzemeltetés.`,
    html: `<p>A(z) <strong>${task}</strong> cron ${attempts} próbálkozás után sem sikerült.</p><pre>${error}</pre>`,
  })
}

export async function runCronTaskWithRetries<T>(
  task: string,
  fn: () => Promise<T>,
  opts?: { maxAttempts?: number }
): Promise<CronTaskResult<T>> {
  const maxAttempts = opts?.maxAttempts ?? DEFAULT_ATTEMPTS
  let lastError = ''
  for (let i = 0; i < maxAttempts; i++) {
    const wait = BACKOFF_MS[i] ?? 15_000
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    try {
      const result = await fn()
      if (isDbConfigured()) {
        await prisma.gulumenAiLearningLog.create({
          data: {
            action: 'cron_task_success',
            note: task,
            snapshot: { attempts: i + 1, at: new Date().toISOString() },
          },
        })
      }
      return { ok: true, attempts: i + 1, result }
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'task_failed'
      logger.warn({ task, attempt: i + 1, lastError }, 'cron task attempt failed')
    }
  }
  await logCronFailure(task, lastError, maxAttempts)
  await notifyCronFailure(task, lastError, maxAttempts)
  return { ok: false, attempts: maxAttempts, error: lastError }
}