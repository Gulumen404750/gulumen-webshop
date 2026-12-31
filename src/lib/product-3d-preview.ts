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


/** A camera is approved only for an exact immutable model + first still + offered color. */
export type VerifiedProductCamera = {
  sku: string
  modelUrl: string
  posterColors: readonly { url: string; hex: string }[]
  thetaDeg: number
  phiDeg: number
  radiusMeters: number
  targetMeters: readonly [number, number, number]
  fieldOfViewDeg: number
}

// Native Studio perspective camera: the product is rotated in Blender, so its yaw is
// NOT the model-viewer azimuth. Only register independently verified source/GLB pairs.
// GUL-1677 exact STL/GLB registration (max symmetric vertex error 2.69e-9 m),
// native yaw=210°, elevation=46°, lens=70mm on a 36mm square sensor, zoom=100%.
// Approved PBR first stills are currently preuploaded, not necessarily storefront-bound.
export const VERIFIED_PRODUCT_CAMERAS: readonly VerifiedProductCamera[] = [{
  sku: 'GUL-1677',
  modelUrl: 'https://gulumen.b-cdn.net/models/model-1798639554911-pivpdgjq.glb',
  posterColors: [
    { hex: '#16a34a', url: 'https://gulumen.b-cdn.net/products/pbr-20261230-GUL-1677-green-v1-4948625f.webp' },
    { hex: '#ffffff', url: 'https://gulumen.b-cdn.net/products/pbr-20261230-GUL-1677-white-v1-52b947d9.webp' },
    { hex: '#c41e3a', url: 'https://gulumen.b-cdn.net/products/pbr-20261230-GUL-1677-red-v1-75930f3f.webp' },
    { hex: '#2563eb', url: 'https://gulumen.b-cdn.net/products/pbr-20261230-GUL-1677-blue-v1-78c65461.webp' },
  ],
  thetaDeg: 150, phiDeg: 44, radiusMeters: 0.507402811889,
  targetMeters: [0, 0.018967284214, 0], fieldOfViewDeg: 28.841546255022,
}]

export function verifiedProductCamera(
  product: Pick<Product, 'sku' | 'modelUrl'>,
  posterUrl: string | null | undefined,
  selectedHex: string | undefined,
  registry: readonly VerifiedProductCamera[] = VERIFIED_PRODUCT_CAMERAS,
): VerifiedProductCamera | undefined {
  const modelUrl = approvedProductModelUrl(product.modelUrl)
  const hex = selectedHex ? normalizeHexColor(selectedHex, '') : ''
  if (!modelUrl || !product.sku || !posterUrl || !hex) return undefined
  return registry.find((profile) => profile.sku === product.sku && profile.modelUrl === modelUrl &&
    profile.posterColors.some((poster) => poster.url === posterUrl && poster.hex === hex) &&
    Number.isFinite(profile.thetaDeg) && Math.abs(profile.thetaDeg) <= 360 &&
    Number.isFinite(profile.phiDeg) && profile.phiDeg > 0 && profile.phiDeg < 180 &&
    Number.isFinite(profile.radiusMeters) && profile.radiusMeters > 0 && profile.radiusMeters <= 100 &&
    profile.targetMeters.length === 3 && profile.targetMeters.every((v) => Number.isFinite(v) && Math.abs(v) <= 100) &&
    Number.isFinite(profile.fieldOfViewDeg) && profile.fieldOfViewDeg >= 15 && profile.fieldOfViewDeg <= 70)
}
