import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireAdminOrPendingTwoFactor = vi.fn()
const getAdminActor = vi.fn()
const isDbConfigured = vi.fn()
const saveAdminTotpSetup = vi.fn()
const getAdminTwoFactorState = vi.fn()
const consumeAdminTotpCode = vi.fn()
const logAdminAction = vi.fn()
const generateTotpSecret = vi.fn()
const buildTotpAuthUrl = vi.fn()
const totpQrDataUrl = vi.fn()
const verifyTotpCode = vi.fn()
const rateLimit = vi.fn()

vi.mock('@/lib/admin-auth', () => ({
  requireAdminOrPendingTwoFactor: () => requireAdminOrPendingTwoFactor(),
  getAdminActor: () => getAdminActor(),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => isDbConfigured(),
}))

vi.mock('@/lib/admin-2fa', () => ({
  saveAdminTotpSetup: (...args: unknown[]) => saveAdminTotpSetup(...args),
  getAdminTwoFactorState: () => getAdminTwoFactorState(),
  consumeAdminTotpCode: (...args: unknown[]) => consumeAdminTotpCode(...args),
}))

vi.mock('@/lib/admin-audit', () => ({
  logAdminAction: (...args: unknown[]) => logAdminAction(...args),
}))

vi.mock('@/lib/rate-limit', () => ({
  rateLimit: (...args: unknown[]) => rateLimit(...args),
}))

vi.mock('@/lib/admin-totp', () => ({
  generateTotpSecret: () => generateTotpSecret(),
  buildTotpAuthUrl: (...args: unknown[]) => buildTotpAuthUrl(...args),
  totpQrDataUrl: (...args: unknown[]) => totpQrDataUrl(...args),
  normalizeTotpCode: (code: unknown) =>
    typeof code === 'string' && /^\d{6}$/.test(code.replace(/\s+/g, ''))
      ? code.replace(/\s+/g, '')
      : null,
  verifyTotpCode: (...args: unknown[]) => verifyTotpCode(...args),
}))

describe('POST /api/admin/2fa/setup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminOrPendingTwoFactor.mockResolvedValue('admin')
    getAdminActor.mockResolvedValue({ id: 'admin', username: 'admin', role: 'owner', bootstrap: true })
    isDbConfigured.mockReturnValue(true)
    generateTotpSecret.mockReturnValue('JBSWY3DPEHPK3PXP')
    buildTotpAuthUrl.mockReturnValue('otpauth://totp/Gulumen:admin?secret=JBSWY3DPEHPK3PXP')
    totpQrDataUrl.mockResolvedValue('data:image/png;base64,AAA')
    saveAdminTotpSetup.mockResolvedValue(undefined)
    logAdminAction.mockResolvedValue(undefined)
    rateLimit.mockResolvedValue({ ok: true })
    getAdminTwoFactorState.mockResolvedValue({
      isTwoFactorEnabled: false,
      totpSecret: null,
      pendingTotpSecret: null,
    })
  })

  it('first setup returns QR payload and stores secret with 2FA still disabled', async () => {
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(new Request('http://localhost/api/admin/2fa/setup', { method: 'POST' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.secret).toBe('JBSWY3DPEHPK3PXP')
    expect(data.qrDataUrl).toMatch(/^data:image\/png/)
    expect(data.isTwoFactorEnabled).toBe(false)
    expect(saveAdminTotpSetup).toHaveBeenCalledWith('JBSWY3DPEHPK3PXP')
    expect(consumeAdminTotpCode).not.toHaveBeenCalled()
  })

  it('requires a valid current TOTP before re-enroll and does not overwrite without it', async () => {
    getAdminTwoFactorState.mockResolvedValue({
      isTwoFactorEnabled: true,
      totpSecret: 'ACTIVESECRET',
      pendingTotpSecret: null,
    })
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(new Request('http://localhost/api/admin/2fa/setup', { method: 'POST' }))
    expect(res.status).toBe(400)
    expect(saveAdminTotpSetup).not.toHaveBeenCalled()
  })

  it('rejects an invalid step-up TOTP on re-enroll', async () => {
    getAdminTwoFactorState.mockResolvedValue({
      isTwoFactorEnabled: true,
      totpSecret: 'ACTIVESECRET',
      pendingTotpSecret: null,
    })
    consumeAdminTotpCode.mockResolvedValue(false)
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(
      new Request('http://localhost/api/admin/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '000000' }),
      })
    )
    expect(res.status).toBe(401)
    expect(consumeAdminTotpCode).toHaveBeenCalledWith('ACTIVESECRET', '000000')
    expect(saveAdminTotpSetup).not.toHaveBeenCalled()
  })

  it('stores a pending secret after a valid step-up TOTP and reports 2FA still enabled', async () => {
    getAdminTwoFactorState.mockResolvedValue({
      isTwoFactorEnabled: true,
      totpSecret: 'ACTIVESECRET',
      pendingTotpSecret: null,
    })
    consumeAdminTotpCode.mockResolvedValue(true)
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(
      new Request('http://localhost/api/admin/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '123456' }),
      })
    )
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.isTwoFactorEnabled).toBe(true)
    expect(consumeAdminTotpCode).toHaveBeenCalledWith('ACTIVESECRET', '123456')
    expect(saveAdminTotpSetup).toHaveBeenCalledWith('JBSWY3DPEHPK3PXP')
  })

  it('allows first-time setup with a pending login token', async () => {
    requireAdminOrPendingTwoFactor.mockResolvedValue('pending')
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(new Request('http://localhost/api/admin/2fa/setup', { method: 'POST' }))
    expect(res.status).toBe(200)
    expect(saveAdminTotpSetup).toHaveBeenCalledWith('JBSWY3DPEHPK3PXP')
  })

  it('rejects re-enroll from a pending login token when 2FA is already on', async () => {
    requireAdminOrPendingTwoFactor.mockResolvedValue('pending')
    getAdminTwoFactorState.mockResolvedValue({
      isTwoFactorEnabled: true,
      totpSecret: 'ACTIVESECRET',
      pendingTotpSecret: null,
    })
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(new Request('http://localhost/api/admin/2fa/setup', { method: 'POST' }))
    expect(res.status).toBe(401)
    expect(saveAdminTotpSetup).not.toHaveBeenCalled()
  })

  it('returns 401 when not admin', async () => {
    requireAdminOrPendingTwoFactor.mockResolvedValue(null)
    const { POST } = await import('@/app/api/admin/2fa/setup/route')
    const res = await POST(new Request('http://localhost/api/admin/2fa/setup', { method: 'POST' }))
    expect(res.status).toBe(401)
    expect(saveAdminTotpSetup).not.toHaveBeenCalled()
  })
})
