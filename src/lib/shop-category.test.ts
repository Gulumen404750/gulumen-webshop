import { describe, expect, it } from 'vitest'
import {
  productInShopCategory,
  resolveShopCategoryView,
  resolveThreeDSubcategorySlug,
  shopCategoryListingHref,
} from './shop-category'

const kitchen = { category: '3d-konyha' }
const home = { category: '3d-otthon' }
const bag = { category: 'taskak' }

describe('resolveThreeDSubcategorySlug', () => {
  it('maps short and full slugs onto the 3D subcategory', () => {
    expect(resolveThreeDSubcategorySlug('konyha')).toBe('3d-konyha')
    expect(resolveThreeDSubcategorySlug('3d-otthon')).toBe('3d-otthon')
    expect(resolveThreeDSubcategorySlug('3d-nyomtatott')).toBeNull()
    expect(resolveThreeDSubcategorySlug('taskak')).toBeNull()
  })
})

describe('shop category filter', () => {
  it('keeps ?kategoria=3d-nyomtatott&sub=3d-konyha', () => {
    const view = resolveShopCategoryView('3d-nyomtatott', '3d-konyha')
    expect(productInShopCategory(kitchen, view)).toBe(true)
    expect(productInShopCategory(home, view)).toBe(false)
    expect(productInShopCategory(bag, view)).toBe(false)
  })

  it('accepts the legacy short slug ?kategoria=konyha', () => {
    const view = resolveShopCategoryView('konyha', '')
    expect(view).toEqual({ is3D: true, subcategory: '3d-konyha', plainCategory: null })
    expect(productInShopCategory(kitchen, view)).toBe(true)
    expect(productInShopCategory(home, view)).toBe(false)
  })

  it('accepts a breadcrumb slug ?kategoria=3d-otthon and a short sub', () => {
    const fromCategory = resolveShopCategoryView('3d-otthon', '')
    expect(productInShopCategory(home, fromCategory)).toBe(true)
    expect(productInShopCategory(kitchen, fromCategory)).toBe(false)

    const fromShortSub = resolveShopCategoryView('3d-nyomtatott', 'kert')
    expect(fromShortSub.subcategory).toBe('3d-kert')
    expect(productInShopCategory({ category: '3d-kert' }, fromShortSub)).toBe(true)
  })

  it('lists every 3D product when no subcategory is chosen', () => {
    const view = resolveShopCategoryView('', '')
    expect(productInShopCategory(kitchen, view)).toBe(true)
    expect(productInShopCategory(bag, view)).toBe(false)
  })

  it('still filters non-3D categories exactly', () => {
    const view = resolveShopCategoryView('taskak', '')
    expect(view.is3D).toBe(false)
    expect(productInShopCategory(bag, view)).toBe(true)
    expect(productInShopCategory(kitchen, view)).toBe(false)
  })
})

describe('shopCategoryListingHref', () => {
  it('points breadcrumb category links at the canonical subcategory listing', () => {
    expect(shopCategoryListingHref('3d-otthon')).toBe(
      '/termekek?kategoria=3d-nyomtatott&sub=3d-otthon'
    )
    expect(shopCategoryListingHref('konyha')).toBe(
      '/termekek?kategoria=3d-nyomtatott&sub=3d-konyha'
    )
    expect(shopCategoryListingHref('taskak')).toBe('/termekek?kategoria=taskak')
  })
})
