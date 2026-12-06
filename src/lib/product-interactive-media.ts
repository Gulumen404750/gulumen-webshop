import type { Product } from '@/lib/data'
import { hasValidModelUrl } from '@/lib/data'
import { getProductTurntable } from '@/lib/product-turntable'

/** Legalább ennyi kocka kell a valódi 360°-os sávhoz (síkkép forgatás nélkül). */
export const MIN_USABLE_360_FRAMES = 4

export type ProductInteractiveMedia =
  | { kind: 'glb'; glbUrl: string }
  | { kind: 'frames360'; frames: string[] }
  | { kind: 'none' }

function normalizeFrames(frames: string[] | undefined | null): string[] {
  if (!frames?.length) return []
  return frames.filter((u) => typeof u === 'string' && u.trim())
}

/** DB-ből: GLB modell vagy 360° kockasor — slug-lista nélkül. */
export function resolveProductInteractiveMedia(
  product: Pick<Product, 'modelUrl' | 'images360' | 'slug'>
): ProductInteractiveMedia {
  const glb = (product.modelUrl ?? '').trim()
  if (hasValidModelUrl(glb)) {
    return { kind: 'glb', glbUrl: glb }
  }
  const slug = (product.slug ?? '').trim()
  if (slug) {
    const turntable = getProductTurntable(slug)
    if (turntable?.glbUrl) {
      return { kind: 'glb', glbUrl: turntable.glbUrl }
    }
  }
  const frames = normalizeFrames(product.images360)
  if (frames.length >= MIN_USABLE_360_FRAMES) {
    return { kind: 'frames360', frames }
  }
  return { kind: 'none' }
}

export function productHasInteractiveSpin(
  product: Pick<Product, 'modelUrl' | 'images360' | 'slug'>
): boolean {
  return resolveProductInteractiveMedia(product).kind !== 'none'
}

export type Product360CatalogRow = {
  id: string
  slug: string
  name: string
  hasGlb: boolean
  frameCount: number
  usable: boolean
  kind: ProductInteractiveMedia['kind']
}

export function auditProduct360Catalog(
  products: Array<
    Pick<Product, 'id' | 'slug' | 'name' | 'modelUrl' | 'images360' | 'type' | 'active' | 'archived'>
  >
): { withMedia: Product360CatalogRow[]; missing: Product360CatalogRow[] } {
  const stock = products.filter(
    (p) => p.type !== 'sourcing_deal' && p.active !== false && p.archived !== true
  )
  const withMedia: Product360CatalogRow[] = []
  const missing: Product360CatalogRow[] = []
  for (const p of stock) {
    const media = resolveProductInteractiveMedia(p)
    const frames = normalizeFrames(p.images360)
    const row: Product360CatalogRow = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      hasGlb: hasValidModelUrl(p.modelUrl) || resolveProductInteractiveMedia(p).kind === 'glb',
      frameCount: frames.length,
      usable: media.kind !== 'none',
      kind: media.kind,
    }
    if (row.usable) withMedia.push(row)
    else missing.push(row)
  }
  withMedia.sort((a, b) => a.name.localeCompare(b.name, 'hu'))
  missing.sort((a, b) => a.name.localeCompare(b.name, 'hu'))
  return { withMedia, missing }
}