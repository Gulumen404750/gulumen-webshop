/**
 * Checkout idempotencia – Upstash Redis (multi-instance); fallback in-memory Map.
 * A kulcs a felhasználóhoz / vendég e-mailhez kötött; SET NX az első írásnál.
 */

import { createHash } from 'crypto'
import { getRedis, isRedisConfigured } from '@/lib/redis'

const TTL_MS = 24 * 60 * 60 * 1000
const TTL_SEC = 24 * 60 * 60
const REDIS_PREFIX = 'idem:'
const LOCK_PREFIX = 'idemlock:'

type CachedResponse = {
  body: unknown
  status: number
  headers: Record<string, string>
  createdAt: number
  owner: string
}

const store = new Map<string, CachedResponse>()
const locks = new Map<string, number>()

function pruneExpired(): void {
  const now = Date.now()
  Array.from(store.entries()).forEach(([key, entry]) => {
    if (now - entry.createdAt > TTL_MS) store.delete(key)
  })
  Array.from(locks.entries()).forEach(([key, createdAt]) => {
    if (now - createdAt > TTL_MS) locks.delete(key)
  })
}

export function bindIdempotencyOwner(params: {
  userId?: string | null
  guestEmail?: string | null
}): string {
  const userId = params.userId?.trim()
  if (userId) return `user:${userId}`
  const email = params.guestEmail?.trim().toLowerCase()
  if (email) return `guest:${email}`
  return 'anon'
}

export function scopedIdempotencyKey(rawKey: string, owner: string): string {
  return createHash('sha256').update(`${owner}:${rawKey}`).digest('hex')
}

export async function getIdempotentResponse(
  key: string,
  owner?: string
): Promise<{ body: unknown; status: number; headers: Record<string, string> } | null> {
  if (isRedisConfigured()) {
    try {
      const redis = getRedis()
      if (redis) {
        const raw = await redis.get<CachedResponse>(REDIS_PREFIX + key)
        if (!raw) return null
        if (owner && raw.owner && raw.owner !== owner) return null
        return { body: raw.body, status: raw.status, headers: raw.headers ?? {} }
      }
    } catch (err) {
      console.warn('[idempotency] Redis get failed, memory fallback:', err)
    }
  }

  pruneExpired()
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() - entry.createdAt > TTL_MS) {
    store.delete(key)
    return null
  }
  if (owner && entry.owner !== owner) return null
  return { body: entry.body, status: entry.status, headers: entry.headers }
}

/** true, ha ez a hívó foglalta le a kulcsot (SET NX). */
export async function claimIdempotencyLock(key: string): Promise<boolean> {
  if (isRedisConfigured()) {
    try {
      const redis = getRedis()
      if (redis) {
        const ok = await redis.set(LOCK_PREFIX + key, '1', { nx: true, ex: 120 })
        return ok === 'OK'
      }
    } catch (err) {
      console.warn('[idempotency] Redis lock failed, memory fallback:', err)
    }
  }
  pruneExpired()
  if (locks.has(key) || store.has(key)) return false
  locks.set(key, Date.now())
  return true
}

export async function setIdempotentResponse(
  key: string,
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
  owner = 'anon'
): Promise<void> {
  const entry: CachedResponse = { body, status, headers, createdAt: Date.now(), owner }

  if (isRedisConfigured()) {
    try {
      const redis = getRedis()
      if (redis) {
        await redis.set(REDIS_PREFIX + key, entry, { ex: TTL_SEC, nx: true })
        return
      }
    } catch (err) {
      console.warn('[idempotency] Redis set failed, memory fallback:', err)
    }
  }

  pruneExpired()
  if (!store.has(key)) store.set(key, entry)
}

export function getIdempotencyKey(request: Request): string | null {
  const key = request.headers.get('Idempotency-Key')?.trim()
  if (!key || key.length > 128) return null
  return key
}
