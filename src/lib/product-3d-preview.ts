import type { Product } from '@/lib/data'
import { getAvailableColorVariants, getBaseColorVariant, normalizeHexColor, type ColorVariant } from '@/lib/filamentColors'
import { urlContainsAccessKeyQuery } from '@/lib/sanitize-media-url'

/** Only explicitly assigned, storefront-owned web GLBs. No slug guessing or source STL/3MF URLs. */
export function approvedProductModelUrl(modelUrl?: string | null): string | null {
  const value = modelUrl?.trim()
  if (!value || value.includes('\\') || urlContainsAccessKeyQuery(value)) return null
  try {
    const relative = value.startsWith('/') && !value.startsWith('//')
    const parsed = new URL(value, 'https://gulumen.com')
    if (!relative && (!value.startsWith('https://') || parsed.protocol !== 'https:' || !['gulumen.com', 'www.gulumen.com', 'gulumen.b-cdn.net'].includes(parsed.hostname))) return null
    if (parsed.username || parsed.password || parsed.port || !/\.glb$/i.test(parsed.pathname)) return null
    return relative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.href
  } catch { return null }
}

/** Cards prefer an offered non-white variant with its own photos, never manufacture a color. */
export function productCardPreviewColor(product: Pick<Product, 'colorImages' | 'isColorable'>): ColorVariant | null {
  const colors = getAvailableColorVariants(product.colorImages, !!product.isColorable)
  const base = getBaseColorVariant(colors) ?? colors[0] ?? null
  const hasNonWhitePhoto = (v: ColorVariant) => {
    const hex = normalizeHexColor(v.hex, '')
    return v.images.length > 0 && Boolean(hex) && hex !== '#ffffff'
  }
  if (base && hasNonWhitePhoto(base)) return base
  return colors.find(hasNonWhitePhoto) ?? base
}

export type MeterDimensions = { x: number; y: number; z: number }
export type VerifiedArModel = { sku: string; modelUrl: string; dimensionsMeters: MeterDimensions }

/**
 * Fill only after the actual published GLB has been checked against the approved Studio/slicer
 * assembled-product XYZ dimensions (mm / 1000), with corresponding GLB axes. A versioned
 * modelUrl must uniquely identify that verified binary. Do not list print-plate extents or
 * unverified/multi-part assemblies. The current models are NOT metre-verified.
 */
export const VERIFIED_AR_MODELS: readonly VerifiedArModel[] = []

export function verifiedArModelForProduct(
  product: Pick<Product, 'sku' | 'modelUrl'>,
  registry: readonly VerifiedArModel[] = VERIFIED_AR_MODELS
): VerifiedArModel | undefined {
  const url = approvedProductModelUrl(product.modelUrl)
  if (!url || !product.sku) return undefined
  return registry.find((entry) => entry.sku === product.sku && entry.modelUrl === url && validDimensions(entry.dimensionsMeters))
}

function validDimensions(d: MeterDimensions): boolean {
  return [d.x, d.y, d.z].every((v) => Number.isFinite(v) && v > 0)
}

/** Reject a scale/unit mismatch: compare the actual loaded model, not the camera framing. */
export function arDimensionsMatch(actual: MeterDimensions | undefined, expected: MeterDimensions): boolean {
  return !!actual && validDimensions(actual) && validDimensions(expected) && (['x','y','z'] as const).every(
    (axis) => Math.abs(actual[axis] - expected[axis]) <= Math.max(0.001, expected[axis] * 0.01)
  )
}
