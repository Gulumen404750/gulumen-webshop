/**
 * Auth: JWT cookie session (email/jelszó) + NextAuth JWT (Google OAuth).
 * getToken() dinamikus secret-tel – elkerüli a Railway NO_SECRET build/runtime problémákat.
 */
import { SignJWT, jwtVerify } from 'jose'
import { decode } from 'next-auth/jwt'
import { resolveJwtSecret, resolveNextAuthSecret } from '@/lib/bootstrap-auth-env'

const COOKIE_NAME = 'gulumen-session'
const JWT_ISSUER = 'gulumen'
const JWT_AUDIENCE = 'gulumen-app'
const MAX_AGE_SEC = 30 * 24 * 60 * 60 // 30 nap
const SESSION_VERSION_CLAIM = 'sv'

export type SessionUser = {
  userId: string
  email: string
  provider?: 'credentials' | 'google'
  isNewUser?: boolean
}

function getSecret(): Uint8Array | null {
  const secret = resolveJwtSecret()
  if (!secret || secret.length < 16) return null
  return new TextEncoder().encode(secret)
}

/** True ha JWT titok be van állítva (legalább 16 karakter). */
export function isJwtConfigured(): boolean {
  return getSecret() !== null
}

function parseSessionVersion(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(n) || n < 0) return 0
  return n
}

async function loadLiveUser(userId: string): Promise<{
  id: string
  email: string
  sessionVersion: number
} | null> {
  const { isDbConfigured, prisma } = await import('@/lib/prisma')
  if (isDbConfigured()) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, sessionVersion: true },
    })
  }
  const { devFindUserById } = await import('@/lib/dev-auth')
  const dev = devFindUserById(userId)
  if (!dev) return null
  return { id: dev.id, email: dev.email, sessionVersion: 0 }
}

async function sessionMatchesLiveUser(
  userId: string,
  email: string,
  tokenVersion: number
): Promise<boolean> {
  const { isDbConfigured } = await import('@/lib/prisma')
  if (!isDbConfigured()) return true
  const live = await loadLiveUser(userId)
  if (!live) return false
  if (live.email.trim().toLowerCase() !== email.trim().toLowerCase()) return false
  return live.sessionVersion === tokenVersion
}

async function getCredentialsSession(request: Request): Promise<SessionUser | null> {
  const secret = getSecret()
  if (!secret) return null
  const cookie = request.headers.get('cookie')
  if (!cookie) return null
  const match = cookie.match(new RegExp(`(?:^|;)\\s*${COOKIE_NAME}=([^;]+)`))
  const token = match?.[1]
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    })
    const sub = payload.sub
    const email = payload.email as string | undefined
    if (!sub || !email) return null
    const emailNorm = email.trim().toLowerCase()
    const sv = parseSessionVersion(payload[SESSION_VERSION_CLAIM])
    if (!(await sessionMatchesLiveUser(sub, emailNorm, sv))) return null
    return { userId: sub, email: emailNorm, provider: 'credentials' }
  } catch {
    return null
  }
}

function getNextAuthSessionToken(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined
  const cookieNames = ['__Secure-next-auth.session-token', 'next-auth.session-token']
  for (const name of cookieNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = cookieHeader.match(new RegExp(`(?:^|;)\\s*${escaped}=([^;]+)`))
    if (match?.[1]) return decodeURIComponent(match[1])
  }
  return undefined
}

async function getGoogleSession(request: Request): Promise<SessionUser | null> {
  const secret = resolveNextAuthSecret()
  if (!secret) return null
  const sessionToken = getNextAuthSessionToken(request.headers.get('cookie'))
  if (!sessionToken) return null
  try {
    const token = await decode({ token: sessionToken, secret })
    if (!token?.email) return null
    const email = String(token.email).trim().toLowerCase()
    const userId = (token.userId as string | undefined) || (token.sub as string | undefined)
    if (!userId) return null
    const sv = parseSessionVersion(token[SESSION_VERSION_CLAIM] ?? token.sessionVersion)
    if (!(await sessionMatchesLiveUser(userId, email, sv))) return null
    return {
      userId,
      email,
      provider: 'google',
      isNewUser: token.isNewUser === true,
    }
  } catch {
    return null
  }
}

/** App Router szerverkomponensekhez (nincs Request). */
export async function getServerSession(): Promise<SessionUser | null> {
  const { headers } = await import('next/headers')
  const h = await headers()
  const cookie = h.get('cookie') ?? ''
  const request = new Request('http://gulumen.local', { headers: { cookie } })
  return getSession(request)
}

export async function getSession(request: Request): Promise<SessionUser | null> {
  const credentials = await getCredentialsSession(request)
  if (credentials) return credentials
  return getGoogleSession(request)
}

/** Prisma User.id – kedvelésekhez és wishlisthez (email/jelszó és Google OAuth). */
export async function resolveSessionUserId(session: SessionUser): Promise<string | null> {
  const sessionId = session.userId?.trim()
  const email = session.email?.trim().toLowerCase()
  if (!sessionId) return null
  const { isDbConfigured, prisma } = await import('@/lib/prisma')
  if (isDbConfigured()) {
    const byId = await prisma.user.findUnique({
      where: { id: sessionId },
      select: { id: true, email: true },
    })
    if (!byId) return null
    if (email && byId.email.trim().toLowerCase() !== email) return null
    return byId.id
  }
  const { devFindUserById } = await import('@/lib/dev-auth')
  const byId = devFindUserById(sessionId)
  if (!byId) return sessionId
  if (email && byId.email.trim().toLowerCase() !== email) return null
  return byId.id
}

export async function bumpUserSessionVersion(userId: string): Promise<void> {
  const { isDbConfigured, prisma } = await import('@/lib/prisma')
  if (!isDbConfigured()) return
  await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  })
}

export async function createSession(userId: string, email: string): Promise<string> {
  const secret = getSecret()
  if (!secret) throw new Error('JWT_SECRET not configured')
  const live = await loadLiveUser(userId)
  const sv = live?.sessionVersion ?? 0
  const token = await new SignJWT({ email, [SESSION_VERSION_CLAIM]: sv })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setExpirationTime(Math.floor(Date.now() / 1000) + MAX_AGE_SEC)
    .setIssuedAt(Math.floor(Date.now() / 1000))
    .sign(secret)
  return token
}

export function getSessionCookieHeader(token: string): string {
  const isProd = process.env.NODE_ENV === 'production'
  return [
    `${COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=' + MAX_AGE_SEC,
    ...(isProd ? ['Secure'] : []),
  ].join('; ')
}

export function getClearSessionCookieHeader(): string {
  return [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ].join('; ')
}

export { COOKIE_NAME }
