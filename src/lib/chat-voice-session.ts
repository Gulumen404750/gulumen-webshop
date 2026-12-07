import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { getRedis, isRedisConfigured } from '@/lib/redis'

/** Webes hangbeszélgetés max. hossza (ms). Teszt: CHAT_VOICE_MAX_DURATION_MS. */
export function getChatVoiceMaxDurationMs(): number {
  const raw = process.env.CHAT_VOICE_MAX_DURATION_MS?.trim()
  const n = raw ? Number(raw) : NaN
  if (Number.isFinite(n) && n >= 5_000) return Math.floor(n)
  return 5 * 60_000
}

/** Vevői csend, míg az AI a következő mondatra vár (ms). Teszt: CHAT_VOICE_SILENCE_MS. */
export function getChatVoiceSilenceMs(): number {
  const raw = process.env.CHAT_VOICE_SILENCE_MS?.trim()
  const n = raw ? Number(raw) : NaN
  if (Number.isFinite(n) && n >= 3_000) return Math.floor(n)
  return 45_000
}

export type VoiceSessionPayload = {
  sid: string
  iat: number
  exp: number
}

const REVOKED_PREFIX = 'chat-voice-session:revoked:'
const revokedMemory = new Map<string, number>()

function voiceSessionSecret(): string | null {
  const s = process.env.JWT_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim()
  return s && s.length >= 16 ? s : null
}

function signSegment(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url')
}

export function issueVoiceSessionToken(now = Date.now()): VoiceSessionPayload & { token: string } {
  const secret = voiceSessionSecret()
  if (!secret) {
    throw new Error('Voice session signing secret not configured')
  }
  const maxMs = getChatVoiceMaxDurationMs()
  const iat = now
  const exp = now + maxMs
  const sid = randomBytes(16).toString('hex')
  const payload: VoiceSessionPayload = { sid, iat, exp }
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = signSegment(body, secret)
  return { ...payload, token: `${body}.${sig}` }
}

export function verifyVoiceSessionToken(token: string): VoiceSessionPayload | null {
  const secret = voiceSessionSecret()
  if (!secret || !token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  const expected = signSegment(body, secret)
  try {
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  } catch {
    return null
  }
  try {
    const json = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as VoiceSessionPayload
    if (!json?.sid || typeof json.iat !== 'number' || typeof json.exp !== 'number') return null
    return json
  } catch {
    return null
  }
}

function purgeRevokedMemory(now: number): void {
  for (const [sid, exp] of revokedMemory) {
    if (exp <= now) revokedMemory.delete(sid)
  }
}

export async function revokeVoiceSessionSid(sid: string, exp: number): Promise<void> {
  const ttlSec = Math.max(60, Math.ceil((exp - Date.now()) / 1000))
  const redis = getRedis()
  if (redis) {
    await redis.set(`${REVOKED_PREFIX}${sid}`, '1', { ex: ttlSec })
    return
  }
  purgeRevokedMemory(Date.now())
  revokedMemory.set(sid, Date.now() + ttlSec * 1000)
}

export async function isVoiceSessionSidRevoked(sid: string): Promise<boolean> {
  const redis = getRedis()
  if (redis) {
    const v = await redis.get(`${REVOKED_PREFIX}${sid}`)
    return v != null
  }
  purgeRevokedMemory(Date.now())
  const exp = revokedMemory.get(sid)
  return exp != null && exp > Date.now()
}

export type VoiceSessionCheck =
  | { ok: true; payload: VoiceSessionPayload }
  | { ok: false; reason: 'invalid' | 'expired' | 'revoked' }

export async function checkVoiceSessionToken(
  token: string | undefined | null,
  now = Date.now()
): Promise<VoiceSessionCheck> {
  if (!token?.trim()) return { ok: false, reason: 'invalid' }
  const payload = verifyVoiceSessionToken(token.trim())
  if (!payload) return { ok: false, reason: 'invalid' }
  if (now > payload.exp) return { ok: false, reason: 'expired' }
  if (await isVoiceSessionSidRevoked(payload.sid)) return { ok: false, reason: 'revoked' }
  return { ok: true, payload }
}

export type VoiceConversationPhase =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'capturing'
  | 'thinking'

/** Csend-időzítő csak akkor fut, amíg a vevőtől várunk új mondatot (nem felolvasás / API közben). */
export function shouldRunVoiceSilenceTimeout(phase: VoiceConversationPhase): boolean {
  return phase === 'listening'
}

export function isVoiceSessionExpired(exp: number, now = Date.now()): boolean {
  return now > exp
}

export function voiceSessionUsesRedis(): boolean {
  return isRedisConfigured()
}