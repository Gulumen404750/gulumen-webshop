/**
 * ProductLike – userhez kötött kedvelések (privát), számláló publikus.
 * DB (Prisma) ha DATABASE_URL be van állítva, különben fájl fallback dev-hez.
 */

import path from 'path'
import fs from 'fs'
import { isDbConfigured, prisma } from '@/lib/prisma'
import { toggleLikeWithGamification } from '@/lib/gamification/like-gamification'

const DATA_DIR = path.join(process.cwd(), 'data')
const PRODUCT_LIKES_FILE = path.join(DATA_DIR, 'product-likes.json')

export type ProductLikeRecord = {
  productId: string
  userId: string
  createdAt: string
}

export type ToggleLikeResult = {
  liked: boolean
  likesCount: number
  qualifyingLikeCount?: number
  qualifyingLikeTarget?: number
  pointLimitReached?: boolean
  canEarnLikeProgress?: boolean
  windowResetsAt?: string | null
  dailyBonusQueued?: boolean
  /** @deprecated */
  dailyLikeCount?: number
  /** @deprecated */
  dailyLikeTarget?: number
}

function loadRecords(): ProductLikeRecord[] {
  try {
    if (fs.existsSync(PRODUCT_LIKES_FILE)) {
      const raw = fs.readFileSync(PRODUCT_LIKES_FILE, 'utf-8')
      const data = JSON.parse(raw)
      const arr = Array.isArray(data) ? data : []
      return arr.filter(
        (r): r is ProductLikeRecord =>
          typeof r?.productId === 'string' && typeof r?.userId === 'string' && typeof r?.createdAt === 'string'
      )
    }
  } catch {
    // ignore
  }
  return []
}

function saveRecords(records: ProductLikeRecord[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(PRODUCT_LIKES_FILE, JSON.stringify(records, null, 0), 'utf-8')
  } catch {
    // read-only
  }
}

function fileGetLikesCount(productId: string): number {
  return loadRecords().filter((r) => r.productId === productId).length
}

function legacyUserId(email: string): string {
  return `user-${email.trim().toLowerCase()}`
}

function userIdsForLookup(userId: string, email?: string): Set<string> {
  const ids = new Set<string>([userId])
  if (email) ids.add(legacyUserId(email))
  return ids
}

function fileGetLikedProductIdsByUser(userId: string, email?: string): string[] {
  const userIds = userIdsForLookup(userId, email)
  return Array.from(
    new Set(loadRecords().filter((r) => userIds.has(r.userId)).map((r) => r.productId))
  )
}

function fileHasLike(productId: string, userId: string, email?: string): boolean {
  const userIds = userIdsForLookup(userId, email)
  return loadRecords().some((r) => r.productId === productId && userIds.has(r.userId))
}

function fileToggleLike(
  productId: string,
  userId: string,
  email?: string,
  desiredLiked?: boolean
): { liked: boolean; likesCount: number } {
  const records = loadRecords()
  const userIds = userIdsForLookup(userId, email)
  const idx = records.findIndex((r) => r.productId === productId && userIds.has(r.userId))
  const currentlyLiked = idx >= 0
  const nextLiked = typeof desiredLiked === 'boolean' ? desiredLiked : !currentlyLiked

  if (!nextLiked) {
    if (idx >= 0) records.splice(idx, 1)
    saveRecords(records)
    return { liked: false, likesCount: records.filter((r) => r.productId === productId).length }
  }
  if (idx < 0) {
    records.push({ productId, userId, createdAt: new Date().toISOString() })
    saveRecords(records)
  }
  return { liked: true, likesCount: records.filter((r) => r.productId === productId).length }
}


const LIKEABLE_TYPES = new Set(['stock', 'sourcing_deal'])

/** Nyilvános: termékre vonatkozó like-ok száma. */
export async function getLikesCount(productId: string): Promise<number> {
  if (isDbConfigured()) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { likesCount: true },
    })
    return product?.likesCount ?? 0
  }
  return fileGetLikesCount(productId)
}

/** Lista: az összes kért termék like-száma egy lekérdezésben. Ismeretlen id → 0. */
export async function getLikesCounts(productIds: string[]): Promise<Record<string, number>> {
  const ids = [...new Set(productIds)]
  const counts: Record<string, number> = {}
  for (const id of ids) counts[id] = 0
  if (ids.length === 0) return counts

  if (isDbConfigured()) {
    const rows = await prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, likesCount: true, type: true },
    })
    for (const row of rows) {
      counts[row.id] = LIKEABLE_TYPES.has(row.type) ? row.likesCount : 0
    }
    return counts
  }

  const records = loadRecords()
  for (const id of ids) {
    counts[id] = records.filter((r) => r.productId === id).length
  }
  return counts
}

/** A megadott termékek közül melyeket kedveli a user. Dismisselt ID kimarad. */
export async function getLikedIdsAmong(
  productIds: string[],
  userId: string,
  email?: string
): Promise<string[]> {
  if (productIds.length === 0) return []
  const wanted = new Set(productIds)
  if (isDbConfigured()) {
    const [rows, dismissed] = await Promise.all([
      prisma.productLike.findMany({
        where: { userId, productId: { in: productIds } },
        select: { productId: true },
      }),
      prisma.productDismiss.findMany({
        where: { userId, productId: { in: productIds } },
        select: { productId: true },
      }),
    ])
    const blocked = new Set(dismissed.map((d) => d.productId))
    return rows.map((r) => r.productId).filter((id) => wanted.has(id) && !blocked.has(id))
  }
  const { getDismissedProductIdsByUser } = await import('@/lib/product-dismiss')
  const blocked = new Set(await getDismissedProductIdsByUser(userId))
  return fileGetLikedProductIdsByUser(userId, email).filter((id) => wanted.has(id) && !blocked.has(id))
}

/** User ezt a terméket kedveli-e (privát állapot). */
export async function hasLike(productId: string, userId: string, email?: string): Promise<boolean> {
  if (isDbConfigured()) {
    const row = await prisma.productLike.findUnique({
      where: { productId_userId: { productId, userId } },
    })
    return Boolean(row)
  }
  return fileHasLike(productId, userId, email)
}

/**
 * Toggle like. Vissza: { liked, likesCount, dailyLikeCount?, ... }
 */
export async function toggleLike(
  productId: string,
  userId: string,
  email?: string,
  desiredLiked?: boolean
): Promise<ToggleLikeResult> {
  if (isDbConfigured()) {
    const result = await toggleLikeWithGamification(productId, userId, desiredLiked)
    return {
      liked: result.liked,
      likesCount: result.likesCount,
      qualifyingLikeCount: result.qualifyingLikeCount,
      qualifyingLikeTarget: result.qualifyingLikeTarget,
      pointLimitReached: result.pointLimitReached,
      canEarnLikeProgress: result.canEarnLikeProgress,
      windowResetsAt: result.windowResetsAt,
      dailyBonusQueued: result.dailyBonusQueued,
      dailyLikeCount: result.qualifyingLikeCount,
      dailyLikeTarget: result.qualifyingLikeTarget,
    }
  }
  const fileResult = fileToggleLike(productId, userId, email, desiredLiked)
  if (fileResult.liked) {
    const { forgetProductDismiss } = await import('@/lib/product-dismiss')
    await forgetProductDismiss(userId, productId)
  } else {
    const { rememberProductDismiss } = await import('@/lib/product-dismiss')
    await rememberProductDismiss(userId, productId)
  }
  const { devOnLikeToggle } = await import('@/lib/dev-gamification')
  const gam = devOnLikeToggle(userId, productId, fileResult.liked)
  return { ...fileResult, ...gam }
}

/** User összes kedvenc termék id-ja (privát wishlist). Dismisselt ID soha nem kerül bele. */
export async function getLikedProductIdsByUser(userId: string, email?: string): Promise<string[]> {
  if (isDbConfigured()) {
    const [rows, dismissed] = await Promise.all([
      prisma.productLike.findMany({
        where: { userId },
        select: { productId: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.productDismiss.findMany({
        where: { userId },
        select: { productId: true },
      }),
    ])
    const blocked = new Set(dismissed.map((d) => d.productId))
    return rows.map((r) => r.productId).filter((id) => !blocked.has(id))
  }
  const { getDismissedProductIdsByUser } = await import('@/lib/product-dismiss')
  const blocked = new Set(await getDismissedProductIdsByUser(userId))
  return fileGetLikedProductIdsByUser(userId, email).filter((id) => !blocked.has(id))
}
