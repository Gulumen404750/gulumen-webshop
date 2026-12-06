import { describe, expect, it } from 'vitest'
import { isShopDealsKategoria, shopDealsListHref } from '@/lib/shop-deals-category'

describe('shop-deals-category', () => {
  it('recognises akcios query', () => {
    expect(isShopDealsKategoria('akcios')).toBe(true)
    expect(isShopDealsKategoria('3d-otthon')).toBe(false)
  })

  it('builds shop list href', () => {
    expect(shopDealsListHref('/shop')).toBe('/shop?kategoria=akcios')
  })
})