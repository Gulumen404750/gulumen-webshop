/**
 * Marketing / hírlevél hozzájárulás – elkülönítve a tranzakciós e-mailektől.
 */

import { createHash, randomBytes } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { getPublicSiteUrl } from '@/lib/public-site-url'

const CONFIRM_TTL_MS = 48 * 60 * 60 * 1000
const PROVEN_MARKETING_SOURCES = new Set(['registration', 'newsletter', 'checkout'])

export type MarketingSource =
  | 'registration'
  | 'newsletter'
  | 'checkout'
  | 'admin'
  | 'unsubscribe'

export type MarketingStatus = {
  email: string
  optedIn: boolean
  confirmed: boolean
  canSendMarketing: boolean
  source: string | null
  optedInAt: Date | null
  optedOutAt: Date | null
  unsubToken: string | null
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function newUnsubToken(): string {
  return randomBytes(24).toString('hex')
}

export function hashMarketingConfirmToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newMarketingConfirmToken(): { token: string; hash: string; expiresAt: Date } {
  const token = randomBytes(32).toString('hex')
  return {
    token,
    hash: hashMarketingConfirmToken(token),
    expiresAt: new Date(Date.now() + CONFIRM_TTL_MS),
  }
}

function isProvenMarketingSource(source: string | null | undefined): boolean {
  return Boolean(source && PROVEN_MARKETING_SOURCES.has(source))
}

/** Backfill / admin / leiratkozott / meg nem erősített hozzájárulás nem marketing. */
export function marketingSendAllowed(params: {
  optedIn: boolean
  confirmed: boolean
  source: string | null
  optedOutAt: Date | null
}): boolean {
  if (!params.optedIn || !params.confirmed) return false
  if (params.optedOutAt) return false
  if (!isProvenMarketingSource(params.source)) return false
  return true
}

export async function canSendMarketingEmail(email: string): Promise<boolean> {
  if (!isDbConfigured()) return false
  const status = await getMarketingStatus(email)
  return status.canSendMarketing
}

export async function getMarketingStatus(email: string): Promise<MarketingStatus> {
  const emailNorm = normalizeEmail(email)
  const empty: MarketingStatus = {
    email: emailNorm,
    optedIn: false,
    confirmed: false,
    canSendMarketing: false,
    source: null,
    optedInAt: null,
    optedOutAt: null,
    unsubToken: null,
  }
  if (!isDbConfigured() || !emailNorm) return empty

  const [user, consent] = await Promise.all([
    prisma.user.findUnique({
      where: { email: emailNorm },
      select: {
        marketingOptIn: true,
        marketingOptInAt: true,
        marketingOptOutAt: true,
        marketingOptInSource: true,
      },
    }),
    prisma.marketingConsent.findUnique({ where: { email: emailNorm } }),
  ])

  if (user) {
    const optedIn = user.marketingOptIn
    const confirmed = Boolean(consent?.confirmed && consent.optedIn)
    const source = user.marketingOptInSource ?? consent?.source ?? null
    const optedOutAt = user.marketingOptOutAt ?? consent?.optedOutAt ?? null
    return {
      email: emailNorm,
      optedIn,
      confirmed,
      canSendMarketing: marketingSendAllowed({ optedIn, confirmed, source, optedOutAt }),
      source,
      optedInAt: user.marketingOptInAt ?? consent?.optedInAt ?? null,
      optedOutAt,
      unsubToken: consent?.unsubToken ?? null,
    }
  }

  if (consent) {
    return {
      email: emailNorm,
      optedIn: consent.optedIn,
      confirmed: consent.confirmed,
      canSendMarketing: marketingSendAllowed({
        optedIn: consent.optedIn,
        confirmed: consent.confirmed,
        source: consent.source,
        optedOutAt: consent.optedOutAt,
      }),
      source: consent.source,
      optedInAt: consent.optedInAt,
      optedOutAt: consent.optedOutAt,
      unsubToken: consent.unsubToken,
    }
  }

  return empty
}

export async function setMarketingOptIn(params: {
  email: string
  optedIn: boolean
  source: MarketingSource
  confirmed?: boolean
  userId?: string | null
}): Promise<MarketingStatus> {
  const emailNorm = normalizeEmail(params.email)
  if (!isDbConfigured() || !emailNorm) {
    return {
      email: emailNorm,
      optedIn: false,
      confirmed: false,
      canSendMarketing: false,
      source: null,
      optedInAt: null,
      optedOutAt: null,
      unsubToken: null,
    }
  }

  const now = new Date()
  const confirmed = params.confirmed ?? false
  const existing = await prisma.marketingConsent.findUnique({ where: { email: emailNorm } })
  const previouslyUnsubscribed = Boolean(existing && (!existing.optedIn || existing.optedOutAt))
  // Leiratkozott cím csak tokenes megerősítés után állhat vissza.
  const nextConfirmed =
    params.optedIn &&
    !previouslyUnsubscribed &&
    (confirmed || Boolean(existing?.confirmed && existing?.optedIn))

  const consent = await prisma.marketingConsent.upsert({
    where: { email: emailNorm },
    create: {
      email: emailNorm,
      optedIn: params.optedIn,
      confirmed: params.optedIn ? nextConfirmed : false,
      source: params.source,
      optedInAt: params.optedIn ? now : null,
      optedOutAt: params.optedIn ? null : now,
      unsubToken: newUnsubToken(),
    },
    update: {
      optedIn: params.optedIn,
      confirmed: params.optedIn ? nextConfirmed : false,
      source: params.source,
      optedInAt: params.optedIn ? existing?.optedInAt ?? now : existing?.optedInAt ?? null,
      optedOutAt: params.optedIn
        ? previouslyUnsubscribed && !nextConfirmed
          ? existing?.optedOutAt ?? now
          : null
        : now,
    },
  })

  const user = params.userId
    ? await prisma.user.findUnique({ where: { id: params.userId } })
    : await prisma.user.findUnique({ where: { email: emailNorm } })

  if (user) {
    if (params.optedIn && nextConfirmed) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          marketingOptIn: true,
          marketingOptInAt: user.marketingOptInAt ?? now,
          marketingOptOutAt: null,
          marketingOptInSource: params.source,
        },
      })
    } else if (!params.optedIn) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          marketingOptIn: false,
          marketingOptOutAt: now,
          marketingOptInSource: params.source,
        },
      })
    }
  }

  return {
    email: emailNorm,
    optedIn: consent.optedIn,
    confirmed: consent.confirmed,
    canSendMarketing: marketingSendAllowed({
      optedIn: consent.optedIn,
      confirmed: consent.confirmed,
      source: consent.source,
      optedOutAt: consent.optedOutAt,
    }),
    source: consent.source,
    optedInAt: consent.optedInAt,
    optedOutAt: consent.optedOutAt,
    unsubToken: consent.unsubToken,
  }
}

export async function issueMarketingConfirmToken(email: string): Promise<string | null> {
  if (!isDbConfigured()) return null
  const emailNorm = normalizeEmail(email)
  const issued = newMarketingConfirmToken()
  await prisma.marketingConsent.update({
    where: { email: emailNorm },
    data: {
      confirmTokenHash: issued.hash,
      confirmTokenExpiresAt: issued.expiresAt,
    },
  })
  return issued.token
}

export async function confirmMarketingOptIn(email: string): Promise<boolean> {
  if (!isDbConfigured()) return false
  const emailNorm = normalizeEmail(email)
  const consent = await prisma.marketingConsent.findUnique({ where: { email: emailNorm } })
  if (!consent || !consent.optedIn) return false
  return false
}

export async function confirmMarketingOptInByToken(token: string): Promise<boolean> {
  if (!isDbConfigured() || !token.trim()) return false
  const hash = hashMarketingConfirmToken(token.trim())
  const consent = await prisma.marketingConsent.findUnique({ where: { confirmTokenHash: hash } })
  if (!consent || !consent.optedIn) return false
  if (!consent.confirmTokenExpiresAt || consent.confirmTokenExpiresAt.getTime() < Date.now()) {
    return false
  }

  const now = new Date()
  await prisma.marketingConsent.update({
    where: { id: consent.id },
    data: {
      optedIn: true,
      confirmed: true,
      optedOutAt: null,
      optedInAt: consent.optedInAt ?? now,
      source: consent.source && consent.source !== 'unsubscribe' ? consent.source : 'newsletter',
      confirmTokenHash: null,
      confirmTokenExpiresAt: null,
    },
  })
  await prisma.user.updateMany({
    where: { email: consent.email },
    data: {
      marketingOptIn: true,
      marketingOptInAt: now,
      marketingOptOutAt: null,
      marketingOptInSource:
        consent.source && consent.source !== 'unsubscribe' ? consent.source : 'newsletter',
    },
  })
  return true
}

export async function unsubscribeByToken(
  token: string
): Promise<{ ok: boolean; email?: string }> {
  if (!isDbConfigured() || !token) return { ok: false }
  const consent = await prisma.marketingConsent.findUnique({ where: { unsubToken: token } })
  if (!consent) return { ok: false }

  const now = new Date()
  await prisma.marketingConsent.update({
    where: { id: consent.id },
    data: {
      optedIn: false,
      confirmed: false,
      optedOutAt: now,
      source: 'unsubscribe',
    },
  })
  await prisma.user.updateMany({
    where: { email: consent.email },
    data: {
      marketingOptIn: false,
      marketingOptOutAt: now,
      marketingOptInSource: 'unsubscribe',
    },
  })
  return { ok: true, email: consent.email }
}

export function marketingUnsubscribeUrl(unsubToken: string | null | undefined): string | null {
  if (!unsubToken) return null
  const base = getPublicSiteUrl()
  return `${base}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubToken)}`
}

/** Biztosít unsub tokent (létrehozza a consent sort, ha kell) marketing e-mailhez. */
export async function ensureUnsubToken(email: string): Promise<string | null> {
  if (!isDbConfigured()) return null
  const emailNorm = normalizeEmail(email)
  if (!emailNorm) return null
  const existing = await prisma.marketingConsent.findUnique({ where: { email: emailNorm } })
  if (existing) return existing.unsubToken
  const created = await prisma.marketingConsent.create({
    data: {
      email: emailNorm,
      optedIn: false,
      confirmed: false,
      unsubToken: newUnsubToken(),
    },
  })
  return created.unsubToken
}
