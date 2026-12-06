import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkVoiceSessionToken,
  getChatVoiceMaxDurationMs,
  getChatVoiceSilenceMs,
  isVoiceSessionExpired,
  issueVoiceSessionToken,
  revokeVoiceSessionSid,
  shouldRunVoiceSilenceTimeout,
  verifyVoiceSessionToken,
} from '@/lib/chat-voice-session'

describe('chat-voice-session limits', () => {
  const env = process.env

  afterEach(() => {
    process.env = { ...env }
    vi.restoreAllMocks()
  })

  it('defaults to 5 minutes and 45 seconds', () => {
    delete process.env.CHAT_VOICE_MAX_DURATION_MS
    delete process.env.CHAT_VOICE_SILENCE_MS
    expect(getChatVoiceMaxDurationMs()).toBe(5 * 60_000)
    expect(getChatVoiceSilenceMs()).toBe(45_000)
  })

  it('allows test overrides via env', () => {
    process.env.CHAT_VOICE_MAX_DURATION_MS = '8000'
    process.env.CHAT_VOICE_SILENCE_MS = '4000'
    expect(getChatVoiceMaxDurationMs()).toBe(8000)
    expect(getChatVoiceSilenceMs()).toBe(4000)
  })

  it('silence timer runs only while listening for the shopper', () => {
    expect(shouldRunVoiceSilenceTimeout('listening')).toBe(true)
    expect(shouldRunVoiceSilenceTimeout('speaking')).toBe(false)
    expect(shouldRunVoiceSilenceTimeout('thinking')).toBe(false)
  })
})

describe('chat-voice-session token', () => {
  const secret = 'test-voice-session-secret-32chars!!'

  beforeEach(() => {
    process.env.JWT_SECRET = secret
  })

  it('issues and verifies token within max window', async () => {
    const now = 1_700_000_000_000
    const issued = issueVoiceSessionToken(now)
    expect(verifyVoiceSessionToken(issued.token)?.sid).toBe(issued.sid)
    expect(isVoiceSessionExpired(issued.exp, now + 5 * 60_000)).toBe(false)
    expect(isVoiceSessionExpired(issued.exp, now + 5 * 60_000 + 1)).toBe(true)
    const ok = await checkVoiceSessionToken(issued.token, now + 1000)
    expect(ok.ok).toBe(true)
  })

  it('rejects revoked session on chat', async () => {
    const now = 1_700_000_000_000
    const issued = issueVoiceSessionToken(now)
    await revokeVoiceSessionSid(issued.sid, issued.exp)
    const check = await checkVoiceSessionToken(issued.token, now + 1000)
    expect(check.ok).toBe(false)
    if (!check.ok) expect(check.reason).toBe('revoked')
  })
})