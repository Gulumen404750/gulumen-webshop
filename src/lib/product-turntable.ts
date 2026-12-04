/**
 * Előrenderelt 360° turntable a termékoldalhoz.
 * Nincs adatbázis: a slug → Bunny CDN kockák statikus térképe.
 * Új termék: egy sor a PRODUCT_TURNTABLES mapbe.
 * A frameCount és a framePattern termékenként felülírható; üres objektum = alapértelmezés.
 */

export const PRODUCT_TURNTABLE_CDN_ORIGIN = 'https://gulumen.b-cdn.net/turntable'

/** Alap: 120 kocka, 3°-os lépés. */
export const DEFAULT_TURNTABLE_FRAME_COUNT = 120

/** Alap útvonal a slug mappán belül. %03d = háromjegyű index (000…119). */
export const DEFAULT_TURNTABLE_FRAME_PATTERN = 'frames120/frame_%03d.webp'

/**
 * Üresjárati auto-forgás: egy teljes kör ideje.
 * 120 kockánál ez 100 ms/kocka. Csak ezt kell hangolni.
 * A húzásos forgatás nem ezt használja.
 */
export const PRODUCT_SPIN_TURN_MS = 12_000

/**
 * Vízszintes húzás: ennyi pixel egy teljes kör.
 * A kockaszámtól független, ezért 120 kockánál is finom és gyors marad.
 */
export const PRODUCT_SPIN_DRAG_PX_PER_TURN = 480

export type ProductTurntableOptions = {
  frameCount?: number
  framePattern?: string
}

export type ProductTurntable = {
  frameBaseUrl: string
  frameCount: number
  framePattern: string
}

const PRODUCT_TURNTABLES: Record<string, ProductTurntableOptions> = {
  '16-ferohelyes-aaa-elemtarto': {},
  'geometrikus-vaza': {},
  'fali-sisaktarto': {},
  'mikulassapkas-karacsonyi-vidra': {},
  'macskatal-allvany': {},
}

export function buildProductTurntable(slug: string, options: ProductTurntableOptions = {}): ProductTurntable {
  return {
    frameBaseUrl: `${PRODUCT_TURNTABLE_CDN_ORIGIN}/${slug}`,
    frameCount: options.frameCount ?? DEFAULT_TURNTABLE_FRAME_COUNT,
    framePattern: options.framePattern ?? DEFAULT_TURNTABLE_FRAME_PATTERN,
  }
}

export function getProductTurntable(slug: string): ProductTurntable | null {
  if (!Object.prototype.hasOwnProperty.call(PRODUCT_TURNTABLES, slug)) return null
  return buildProductTurntable(slug, PRODUCT_TURNTABLES[slug])
}

function formatFramePattern(pattern: string, index: number): string {
  const safe = pattern.replace(/\\/g, '/').replace(/^\/+/, '')
  if (safe.includes('..')) return DEFAULT_TURNTABLE_FRAME_PATTERN.replace('%03d', String(index).padStart(3, '0'))
  return safe
    .replace(/%0(\d)d/g, (_match, width: string) => String(index).padStart(Number(width), '0'))
    .replace(/%d/g, String(index))
}

export function turntableFrameUrl(config: Pick<ProductTurntable, 'frameBaseUrl' | 'framePattern'>, index: number): string {
  const base = config.frameBaseUrl.replace(/\/$/, '')
  return `${base}/${formatFramePattern(config.framePattern, index)}`
}

export function turntableFrameUrls(config: ProductTurntable): string[] {
  return Array.from({ length: config.frameCount }, (_, index) => turntableFrameUrl(config, index))
}

/** Auto-forgás kockánkénti ideje. A húzás nem hívja. */
export function spinFrameIntervalMs(
  frameCount: number,
  turnMs: number = PRODUCT_SPIN_TURN_MS
): number {
  if (frameCount <= 0) return turnMs
  return turnMs / frameCount
}

/** Húzás: a kezdő kockától deltaX pixelre eső index, mindkét irányban, körbefordulva. */
export function frameIndexAfterDrag(
  startIndex: number,
  deltaX: number,
  frameCount: number,
  pixelsPerTurn: number = PRODUCT_SPIN_DRAG_PX_PER_TURN
): number {
  if (frameCount <= 0) return 0
  const pxPerFrame = (pixelsPerTurn > 0 ? pixelsPerTurn : 1) / frameCount
  const steps = Math.round(deltaX / pxPerFrame)
  return ((startIndex + steps) % frameCount + frameCount) % frameCount
}
