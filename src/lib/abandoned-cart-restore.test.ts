import { describe, expect, it } from 'vitest'
import {
  abandonedCartRestoreUrl,
  generateRestoreToken,
  hashRestoreToken,
  isLikelyRestoreToken,
  mergeLiveCartWithFrozenOffer,
  resolveRestoredCartLines,
} from './abandoned-cart-restore'
import type { CartItem } from './cart-storage'

describe('abandoned cart restore token', () => {
  it('hashes tokens with SHA-256 hex', () => {
    const { token, hash } = generateRestoreToken()
    expect(hash).toBe(hashRestoreToken(token))
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(isLikelyRestoreToken(token)).toBe(true)
    expect(isLikelyRestoreToken('short')).toBe(false)
  })

  it('builds the cart restore deep link', () => {
    expect(abandonedCartRestoreUrl('abc', 'https://gulumen.hu/')).toBe(
      'https://gulumen.hu/kosar/visszaallitas?token=abc'
    )
  })
})

describe('mergeLiveCartWithFrozenOffer', () => {
  it('keeps products added after the offer was frozen', () => {
    const live: CartItem[] = [{ productId: 'a', qty: 1 }, { productId: 'b', qty: 2 }]
    const frozen: CartItem[] = [{ productId: 'a', qty: 1 }]
    const merged = mergeLiveCartWithFrozenOffer(live, frozen)
    expect(merged).toEqual([
      { productId: 'a', qty: 1 },
      { productId: 'b', qty: 2 },
    ])
  })

  it('preserves higher live qty on overlapping variants', () => {
    const live: CartItem[] = [{ productId: 'a', qty: 3, options: { colorHex: '#f00' } }]
    const frozen: CartItem[] = [{ productId: 'a', qty: 1, options: { colorHex: '#f00' } }]
    expect(mergeLiveCartWithFrozenOffer(live, frozen)[0].qty).toBe(3)
  })

  it('adds frozen-only lines missing from the live cart', () => {
    const live: CartItem[] = [{ productId: 'b', qty: 1 }]
    const frozen: CartItem[] = [{ productId: 'a', qty: 2 }]
    const merged = mergeLiveCartWithFrozenOffer(live, frozen)
    expect(merged.map((i) => i.productId).sort()).toEqual(['a', 'b'])
  })
})

describe('resolveRestoredCartLines', () => {
  it('prefers server-merged items from the restore API', () => {
    const serverItems: CartItem[] = [{ productId: 'a', qty: 2 }, { productId: 'b', qty: 1 }]
    expect(
      resolveRestoredCartLines(
        { items: serverItems, frozenItems: [{ productId: 'a', qty: 1 }], liveItems: [] },
        [{ productId: 'x', qty: 9 }]
      )
    ).toEqual(serverItems)
  })

  it('merges persisted cart with frozen/live when server items are missing', () => {
    const merged = resolveRestoredCartLines(
      {
        frozenItems: [{ productId: 'a', qty: 1 }],
        liveItems: [{ productId: 'b', qty: 2 }],
      },
      [{ productId: 'b', qty: 3 }]
    )
    expect(merged.map((i) => i.productId).sort()).toEqual(['a', 'b'])
    expect(merged.find((i) => i.productId === 'b')?.qty).toBe(3)
  })
})
