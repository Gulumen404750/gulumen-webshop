/**
 * Boltlista kategóriafeloldás.
 * A 3D termék `category` mezője az alkategória slug (pl. 3d-konyha).
 * A kanonikus URL: ?kategoria=3d-nyomtatott&sub=3d-konyha.
 * A régi rövid (?kategoria=konyha) és közvetlen (?kategoria=3d-otthon) linkek ugyanide esnek.
 */
import { is3DProduct, threeDSubcategories, type Product } from '@/lib/data'

export const STOREFRONT_3D_CATEGORY = '3d-nyomtatott'

function asCategoryProduct(category: string): Product {
  return { category } as Product
}

/** 3d-konyha, konyha → 3d-konyha. A fő kategória és az ismeretlen slug null. */
export function resolveThreeDSubcategorySlug(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim().toLowerCase()
  if (!value || value === STOREFRONT_3D_CATEGORY) return null
  const exact = threeDSubcategories.find((c) => c.slug === value)
  if (exact) return exact.slug
  if (!value.startsWith('3d-')) {
    const prefixed = `3d-${value}`
    const byShort = threeDSubcategories.find((c) => c.slug === prefixed)
    if (byShort) return byShort.slug
  }
  return null
}

/** Breadcrumb és kategória-link: mindig a szűrő által értett lista URL. */
export function shopCategoryListingHref(categorySlug: string): string {
  const sub = resolveThreeDSubcategorySlug(categorySlug)
  if (sub) return `/termekek?kategoria=${STOREFRONT_3D_CATEGORY}&sub=${sub}`
  return `/termekek?kategoria=${encodeURIComponent(categorySlug)}`
}

export type ShopCategoryView = {
  /** 3D lista (összes vagy egy alkategória), beleértve a rövid slugokat. */
  is3D: boolean
  subcategory: string | null
  plainCategory: string | null
}

export function resolveShopCategoryView(categoryParam: string, subParam: string): ShopCategoryView {
  const category = categoryParam.trim().toLowerCase()
  const subcategory =
    resolveThreeDSubcategorySlug(subParam) ?? resolveThreeDSubcategorySlug(category)
  const isMainOrEmpty = !category || category === STOREFRONT_3D_CATEGORY
  if (subcategory || isMainOrEmpty) {
    return { is3D: true, subcategory, plainCategory: null }
  }
  return { is3D: false, subcategory: null, plainCategory: category }
}

export function productInShopCategory(
  product: { category?: string | null },
  view: ShopCategoryView
): boolean {
  const category = (product.category ?? '').trim().toLowerCase()
  const threeD = is3DProduct(asCategoryProduct(category))
  if (view.is3D) {
    if (!threeD) return false
    if (!view.subcategory) return true
    return category === view.subcategory
  }
  if (threeD) return false
  if (!view.plainCategory) return true
  return category === view.plainCategory
}
