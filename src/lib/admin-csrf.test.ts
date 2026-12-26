import { describe, expect, it } from 'vitest'
import { ADMIN_CSRF_COOKIE, ADMIN_CSRF_HEADER } from './admin-csrf-constants'
import { evaluateAdminCsrf, generateCsrfToken, timingSafeEqualStr } from './admin-csrf'

function adminRequest(init: {
  method?: string
  path?: string
  origin?: string
  cookie?: string
  csrfHeader?: string
  adminKey?: string
}): Request {
  const headers = new Headers()
  headers.set('host', 'www.gulumen.com')
  if (init.origin) headers.set('origin', init.origin)
  if (init.cookie) headers.set('cookie', init.cookie)
  if (init.csrfHeader) headers.set(ADMIN_CSRF_HEADER, init.csrfHeader)
  if (init.adminKey) headers.set('x-admin-key', init.adminKey)
  return new Request(`https://www.gulumen.com${init.path ?? '/api/admin/products'}`, {
    method: init.method ?? 'POST',
    headers,
  })
}

describe('timingSafeEqualStr', () => {
  it('compares equal tokens', () => {
    expect(timingSafeEqualStr('abc123', 'abc123')).toBe(true)
    expect(timingSafeEqualStr('abc123', 'abc124')).toBe(false)
    expect(timingSafeEqualStr('', 'x')).toBe(false)
  })
})

describe('evaluateAdminCsrf', () => {
  it('skips GET requests', () => {
    const req = adminRequest({ method: 'GET' })
    expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'not_mutating' })
  })

  it('skips login POST after origin check', () => {
    const req = adminRequest({
      path: '/api/admin/login',
      origin: 'https://www.gulumen.com',
    })
    expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'login' })
  })

  it('skips 2FA verify-login POST after origin check', () => {
    const req = adminRequest({
      path: '/api/admin/2fa/verify-login',
      origin: 'https://www.gulumen.com',
    })
    expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'login' })
  })

  it('skips password-reset request and confirm POST after origin check', () => {
    expect(
      evaluateAdminCsrf(
        adminRequest({
          path: '/api/admin/reset/request',
          origin: 'https://www.gulumen.com',
        })
      )
    ).toEqual({ ok: true, reason: 'login' })
    expect(
      evaluateAdminCsrf(
        adminRequest({
          path: '/api/admin/reset/confirm',
          origin: 'https://www.gulumen.com',
        })
      )
    ).toEqual({ ok: true, reason: 'login' })
  })

  it('rejects cross-origin mutating requests', () => {
    const req = adminRequest({ origin: 'https://evil.example' })
    expect(evaluateAdminCsrf(req)).toEqual({ ok: false, reason: 'bad_origin' })
  })

  it('accepts matching double-submit token', () => {
    const token = generateCsrfToken()
    const req = adminRequest({
      origin: 'https://www.gulumen.com',
      cookie: `${ADMIN_CSRF_COOKIE}=${token}`,
      csrfHeader: token,
    })
    expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'valid' })
  })

  it('rejects missing or mismatched tokens', () => {
    const token = generateCsrfToken()
    expect(
      evaluateAdminCsrf(
        adminRequest({
          origin: 'https://www.gulumen.com',
          cookie: `${ADMIN_CSRF_COOKIE}=${token}`,
        })
      )
    ).toEqual({ ok: false, reason: 'missing_token' })

    expect(
      evaluateAdminCsrf(
        adminRequest({
          origin: 'https://www.gulumen.com',
          cookie: `${ADMIN_CSRF_COOKIE}=${token}`,
          csrfHeader: '0'.repeat(token.length),
        })
      )
    ).toEqual({ ok: false, reason: 'mismatch' })
  })

  it('skips CSRF only when x-admin-key matches ADMIN_API_KEY', () => {
    const prev = process.env.ADMIN_API_KEY
    process.env.ADMIN_API_KEY = 'machine-key'
    try {
      const req = adminRequest({ adminKey: 'machine-key' })
      expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'api_key' })
    } finally {
      if (prev === undefined) delete process.env.ADMIN_API_KEY
      else process.env.ADMIN_API_KEY = prev
    }
  })

  it('does not skip CSRF for a non-empty but wrong x-admin-key', () => {
    const prev = process.env.ADMIN_API_KEY
    process.env.ADMIN_API_KEY = 'machine-key'
    try {
      const req = adminRequest({
        adminKey: 'wrong-key',
        origin: 'https://www.gulumen.com',
      })
      expect(evaluateAdminCsrf(req)).toEqual({ ok: false, reason: 'missing_token' })
    } finally {
      if (prev === undefined) delete process.env.ADMIN_API_KEY
      else process.env.ADMIN_API_KEY = prev
    }
  })

  it('treats hidden slug login API as login when ADMIN_URL_SLUG is set', () => {
    const prev = process.env.ADMIN_URL_SLUG
    process.env.ADMIN_URL_SLUG = 'desk-a1b2c3d4'
    try {
      const req = adminRequest({
        path: '/api/desk-a1b2c3d4/login',
        origin: 'https://www.gulumen.com',
      })
      expect(evaluateAdminCsrf(req)).toEqual({ ok: true, reason: 'login' })
    } finally {
      if (prev === undefined) delete process.env.ADMIN_URL_SLUG
      else process.env.ADMIN_URL_SLUG = prev
    }
  })
})
