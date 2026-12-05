import { describe, expect, it, vi, beforeEach } from 'vitest'
import { runCronTaskWithRetries } from '@/lib/gulumen-ai/cron-task-runner'

vi.mock('@/lib/mail', () => ({ sendMail: vi.fn() }))
vi.mock('@/lib/login-alert-email', () => ({ getAdminAlertEmail: () => null }))
vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => false,
  prisma: { gulumenAiLearningLog: { create: vi.fn() } },
}))

describe('cron-task-runner', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns success on first try', async () => {
    const out = await runCronTaskWithRetries('test', async () => ({ ok: 1 }))
    expect(out.ok).toBe(true)
    expect(out.result).toEqual({ ok: 1 })
  })

  it('retries then fails', async () => {
    vi.useFakeTimers()
    let n = 0
    const p = runCronTaskWithRetries(
      'fail-task',
      async () => {
        n++
        throw new Error('boom')
      },
      { maxAttempts: 2 }
    )
    await vi.runAllTimersAsync()
    const out = await p
    vi.useRealTimers()
    expect(out.ok).toBe(false)
    expect(n).toBe(2)
  })
})