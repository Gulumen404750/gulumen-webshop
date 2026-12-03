import { describe, expect, it } from 'vitest'
import { generateCallbackToken, hashCallbackToken, verifyCallbackToken } from '@/lib/coingate/callback-token'

describe('callback token', () => {
  it('hash + timing-safe verify', () => {
    const { token, tokenHash } = generateCallbackToken()
    expect(tokenHash).toBe(hashCallbackToken(token))
    expect(verifyCallbackToken(token, tokenHash)).toBe(true)
    expect(verifyCallbackToken('rossz', tokenHash)).toBe(false)
    expect(verifyCallbackToken('', tokenHash)).toBe(false)
  })
})