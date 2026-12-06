import { NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import {
  checkVoiceSessionToken,
  getChatVoiceMaxDurationMs,
  getChatVoiceSilenceMs,
  issueVoiceSessionToken,
  revokeVoiceSessionSid,
} from '@/lib/chat-voice-session'

export async function POST(request: Request) {
  const limit = await rateLimit(request, { maxPerWindow: 20, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json({ error: 'Túl sok kérés. Próbáld újra később.' }, { status: 429 })
  }

  try {
    const issued = issueVoiceSessionToken()
    return NextResponse.json({
      token: issued.token,
      expiresAt: issued.exp,
      maxDurationMs: getChatVoiceMaxDurationMs(),
      silenceMs: getChatVoiceSilenceMs(),
    })
  } catch (e) {
    console.error('[chat/voice-session] issue failed', e)
    return NextResponse.json({ error: 'Hangsession nem indítható.' }, { status: 503 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const token = typeof body?.token === 'string' ? body.token.trim() : ''
    const check = await checkVoiceSessionToken(token)
    if (check.ok) {
      await revokeVoiceSessionSid(check.payload.sid, check.payload.exp)
    }
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: true })
  }
}