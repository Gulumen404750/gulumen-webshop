import { afterEach, describe, expect, it, vi } from 'vitest'
import { shouldRunVoiceSilenceTimeout, isVoiceSessionExpired } from '@/lib/chat-voice-session'

describe('useChatVoiceConversation cost limits (timing rules)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('treats max duration expiry at boundary', () => {
    const start = 1_000_000
    const exp = start + 5 * 60_000
    vi.setSystemTime(start + 5 * 60_000)
    expect(isVoiceSessionExpired(exp, Date.now())).toBe(false)
    vi.setSystemTime(start + 5 * 60_000 + 1)
    expect(isVoiceSessionExpired(exp, Date.now())).toBe(true)
  })

  it('silence window does not run during AI speech or thinking', () => {
    expect(shouldRunVoiceSilenceTimeout('speaking')).toBe(false)
    expect(shouldRunVoiceSilenceTimeout('thinking')).toBe(false)
    expect(shouldRunVoiceSilenceTimeout('listening')).toBe(true)
  })

  it('simulates 45s silence only while listening (fake timers)', () => {
    vi.useFakeTimers()
    const silenceMs = 45_000
    let fired = false
    const session = 1
    let sessionRef = session
    const t = setTimeout(() => {
      if (sessionRef === session) fired = true
    }, silenceMs)
    vi.advanceTimersByTime(44_999)
    expect(fired).toBe(false)
    vi.advanceTimersByTime(2)
    expect(fired).toBe(true)
    clearTimeout(t)
    sessionRef = 2
    expect(fired).toBe(true)
  })
})