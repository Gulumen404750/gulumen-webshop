import { createHash, randomBytes } from 'crypto'
import type { CartItem } from '@/lib/cart-storage'

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://gulumen.hu').replace(/\/$/, '')

export const ABANDONED_CART_RESTORE_PATH = '/kosar/visszaallitas'

export function hashRestoreToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function generateRestoreToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashRestoreToken(token) }
}

export function abandonedCartRestoreUrl(token: string, appUrl = APP_URL): string {
  const base = appUrl.replace(/\/$/, '')
  return `${base}${ABANDONED_CART_RESTORE_PATH}?token=${encodeURIComponent(token)}`
}

export function isLikelyRestoreToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32,64}$/.test(token)
}

export type FrozenCartPayload = {
  items: CartItem[]
  couponCode?: string | null
}

function cartLineKey(item: CartItem): string {
  const o = item.options
  const color = (o?.colorHex ?? o?.colorName ?? '').trim().toLowerCase()
  const mat = (o?.materialName ?? '').trim().toLowerCase()
  return `${item.productId}::${color}::${mat}`
}

export function sameAbandonedCartLine(a: CartItem, b: CartItem): boolean {
  return cartLineKey(a) === cartLineKey(b)
}

/**
 * Befagyasztott ajánlat + élő kosár: az élő darabszám és a később hozzáadott tételek megmaradnak.
 */
export function mergeLiveCartWithFrozenOffer(live: CartItem[], frozen: CartItem[]): CartItem[] {
  if (frozen.length === 0) return live.map((item) => ({ ...item }))
  const result = live.map((item) => ({ ...item }))
  for (const frozenItem of frozen) {
    const idx = result.findIndex((line) => sameAbandonedCartLine(line, frozenItem))
    if (idx < 0) {
      result.push({ ...frozenItem })
      continue
    }
    const current = result[idx]
    result[idx] = {
      ...frozenItem,
      ...current,
      qty: current.qty,
      options: current.options ?? frozenItem.options,
    }
  }
  return result
}

type RestoreCartApiPayload = {
  items?: CartItem[]
  frozenItems?: CartItem[]
  liveItems?: CartItem[]
}

/**
 * Visszaállított kosár a restore API + lokális kosár alapján.
 * A szerver által összevont `items` az elsődleges (PR #148); üres esetén kliens merge.
 */
export function resolveRestoredCartLines(
  data: RestoreCartApiPayload,
  persistedLive: CartItem[]
): CartItem[] {
  const serverItems = Array.isArray(data.items) ? data.items : []
  if (serverItems.length > 0) return serverItems

  const frozen = Array.isArray(data.frozenItems) ? data.frozenItems : []
  const liveFromServer = Array.isArray(data.liveItems) ? data.liveItems : []
  const liveUnion = mergeLiveCartWithFrozenOffer(persistedLive, liveFromServer)
  if (frozen.length > 0) return mergeLiveCartWithFrozenOffer(liveUnion, frozen)
  return liveUnion
}
