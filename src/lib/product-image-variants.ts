/**
 * Shop termékkép méretváltozatok.
 *
 * Bunny Optimizer NINCS bekapcsolva: a `?width=` query nem méretez.
 * A kártyák ezért előre elkészített WebP fájlokat kérnek:
 *   foto.webp → foto-w400.webp, foto-w800.webp, foto-w1200.webp
 * Ha a változat hiányzik, a megjelenítő az eredetit tölti (kép nem tűnhet el).
 */

import { cleanCdnUrl, isBunnyPullZoneUrl, PLACEHOLDER_IMAGE } from '@/lib/cdn'

export const PRODUCT_IMAGE_VARIANT_WIDTHS = [400, 800, 1200] as const
export type ProductImageVariantWidth = (typeof PRODUCT_IMAGE_VARIANT_WIDTHS)[number]

export const PRODUCT_CARD_VARIANT_WIDTH: ProductImageVariantWidth = 800
export const PRODUCT_CARD_IMAGE_MAX_BYTES = 100 * 1024

const VARIANT_FILE_RE = /-w(400|800|1200)\.webp$/i
const OPTIMIZER_QUERY_KEYS = ['width', 'height', 'quality', 'format']

export function isProductImageVariantWidth(value: number): value is ProductImageVariantWidth {
  return (PRODUCT_IMAGE_VARIANT_WIDTHS as readonly number[]).includes(value)
}

/** Eltávolítja a hatástalan Bunny Optimizer query-t; a path marad. */
export function stripImageOptimizerParams(input: string): string {
  const cleaned = cleanCdnUrl(input)
  if (!cleaned) return ''
  try {
    if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
      const q = cleaned.indexOf('?')
      if (q < 0) return cleaned
      const path = cleaned.slice(0, q)
      const params = new URLSearchParams(cleaned.slice(q + 1))
      for (const key of OPTIMIZER_QUERY_KEYS) params.delete(key)
      const rest = params.toString()
      return rest ? `${path}?${rest}` : path
    }
    const parsed = new URL(cleaned)
    for (const key of OPTIMIZER_QUERY_KEYS) parsed.searchParams.delete(key)
    parsed.hash = ''
    return parsed.toString()
  } catch {
    return cleaned
  }
}

export function isProductImageVariantUrl(input: string | null | undefined): boolean {
  const stripped = stripImageOptimizerParams(String(input ?? ''))
  if (!stripped) return false
  try {
    const path = stripped.startsWith('/') ? stripped.split('?')[0] : new URL(stripped).pathname
    return VARIANT_FILE_RE.test(path)
  } catch {
    return VARIANT_FILE_RE.test(stripped.split('?')[0] ?? '')
  }
}

function splitPathAndQuery(url: string): { path: string; search: string; absolute: URL | null } {
  if (url.startsWith('/') && !url.startsWith('//')) {
    const q = url.indexOf('?')
    return {
      path: q >= 0 ? url.slice(0, q) : url,
      search: q >= 0 ? url.slice(q) : '',
      absolute: null,
    }
  }
  const parsed = new URL(url)
  return { path: parsed.pathname, search: parsed.search, absolute: parsed }
}

function joinPath(path: string, search: string, absolute: URL | null): string {
  if (!absolute) return `${path}${search}`
  absolute.pathname = path
  return absolute.toString()
}

/**
 * Eredeti → `{név}-w{szélesség}.webp` ugyanabban a mappában.
 * Már változatra mutató URL-t nem toldalékol újra.
 */
export function productImageVariantUrl(
  input: string | null | undefined,
  width: ProductImageVariantWidth
): string {
  const original = stripImageOptimizerParams(String(input ?? ''))
  if (!original || original === PLACEHOLDER_IMAGE) return original
  if (isProductImageVariantUrl(original)) return original

  try {
    const { path, search, absolute } = splitPathAndQuery(original)
    const slash = path.lastIndexOf('/')
    const dir = slash >= 0 ? path.slice(0, slash + 1) : ''
    const file = slash >= 0 ? path.slice(slash + 1) : path
    if (!file || file === '.' || file === '..') return original
    const base = file.replace(/\.[a-z0-9]+$/i, '')
    if (!base) return original
    return joinPath(`${dir}${base}-w${width}.webp`, search, absolute)
  } catch {
    return original
  }
}

export function productImageVariantUrls(
  input: string | null | undefined
): Record<ProductImageVariantWidth, string> {
  return {
    400: productImageVariantUrl(input, 400),
    800: productImageVariantUrl(input, 800),
    1200: productImageVariantUrl(input, 1200),
  }
}

/** Bunny pull zone vagy saját /uploads – itt lehetnek változatfájlok. A /img statikus asset nem. */
export function canHaveProductImageVariants(input: string | null | undefined): boolean {
  const original = stripImageOptimizerParams(String(input ?? ''))
  if (!original || original === PLACEHOLDER_IMAGE) return false
  if (original.startsWith('/uploads/')) return true
  return isBunnyPullZoneUrl(original)
}

export type ProductCardImageSources = {
  original: string
  src: string
  srcSet?: string
  sizes: string
}

/**
 * Kártya: srcset a 400/800/1200 változatra, `src` az eredeti.
 * A böngésző a srcset-ből választ; ha a változat 404, a komponens az eredetire vált.
 */
export function buildProductCardImageSources(
  input: string | null | undefined,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
): ProductCardImageSources {
  const original = stripImageOptimizerParams(String(input ?? '')) || PLACEHOLDER_IMAGE
  if (!canHaveProductImageVariants(original) || isProductImageVariantUrl(original)) {
    return { original, src: original, sizes }
  }
  const variants = productImageVariantUrls(original)
  const srcSet = PRODUCT_IMAGE_VARIANT_WIDTHS.map((w) => `${variants[w]} ${w}w`).join(', ')
  return {
    original,
    src: original,
    srcSet,
    sizes,
  }
}

export function variantFilenameForOriginal(filename: string, width: ProductImageVariantWidth): string {
  const trimmed = filename.replace(/^\/+/, '')
  const slash = trimmed.lastIndexOf('/')
  const dir = slash >= 0 ? trimmed.slice(0, slash + 1) : ''
  const file = slash >= 0 ? trimmed.slice(slash + 1) : trimmed
  const base = file.replace(/\.[a-z0-9]+$/i, '')
  return `${dir}${base}-w${width}.webp`
}

/** CDN vagy /uploads URL → storage / lokális relatív path (query nélkül). */
export function storagePathFromImageUrl(input: string | null | undefined): string | null {
  const original = stripImageOptimizerParams(String(input ?? ''))
  if (!original) return null
  try {
    if (original.startsWith('/uploads/')) {
      const rest = original.slice('/uploads/'.length)
      return rest && !rest.includes('..') ? rest : null
    }
    if (original.startsWith('/') && !original.startsWith('//')) return null
    const parsed = new URL(original)
    if (!isBunnyPullZoneUrl(original) && !parsed.hostname.endsWith('.b-cdn.net')) return null
    const path = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))
    if (!path || path.includes('..')) return null
    return path
  } catch {
    return null
  }
}
