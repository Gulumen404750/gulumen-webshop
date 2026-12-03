import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/admin-auth', () => ({
  requireAdminPermission: vi.fn(async () => ({
    ok: true,
    actor: { username: 'owner', role: 'owner' },
  })),
}))

import { authorizePrintBot, authorizePrintQueueRequest } from '@/lib/print-queue/auth'

describe('authorizePrintBot', () => {
  const prev = process.env.PRINT_BOT_API_TOKEN

  afterEach(() => {
    if (prev === undefined) delete process.env.PRINT_BOT_API_TOKEN
    else process.env.PRINT_BOT_API_TOKEN = prev
  })

  it('timing-safe egyezés esetén true', () => {
    process.env.PRINT_BOT_API_TOKEN = 'titkos-bot-token'
    const req = new Request('http://localhost/', {
      headers: { 'x-print-bot-token': 'titkos-bot-token' },
    })
    expect(authorizePrintBot(req)).toBe(true)
  })

  it('hibás token esetén false', () => {
    process.env.PRINT_BOT_API_TOKEN = 'titkos-bot-token'
    const req = new Request('http://localhost/', {
      headers: { 'x-print-bot-token': 'rossz' },
    })
    expect(authorizePrintBot(req)).toBe(false)
  })
})

describe('authorizePrintQueueRequest', () => {
  const prev = process.env.PRINT_BOT_API_TOKEN

  afterEach(() => {
    if (prev === undefined) delete process.env.PRINT_BOT_API_TOKEN
    else process.env.PRINT_BOT_API_TOKEN = prev
  })

  it('print-bot token előbb, mint admin session', async () => {
    process.env.PRINT_BOT_API_TOKEN = 'bot-123'
    const result = await authorizePrintQueueRequest(
      new Request('http://localhost/', { headers: { 'x-print-bot-token': 'bot-123' } })
    )
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.via).toBe('print_bot')
  })
})