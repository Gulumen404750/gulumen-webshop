/**
 * Élő 3D modell a termék kártyáján és a termékoldal fő képén.
 * Nincs adatbázis: slug → Bunny CDN GLB. Új termék: egy sor a mapben.
 */

export const PRODUCT_GLB_CDN_ORIGIN = 'https://gulumen.b-cdn.net/3d-modellek'

/**
 * Üresjárati auto-forgás: egy teljes kör a függőleges tengely körül.
 * Csak ezt kell hangolni. A termékoldali húzás a model-viewer camera-controls-ja.
 */
export const PRODUCT_SPIN_TURN_MS = 12_000

/** Lista: egyszerre ennyi WebGL néző mehet, a többi a poszterkép. */
export const PRODUCT_SPIN_MAX_CARD_VIEWERS = 4

/** WebGL rajzolási felbontás plafonja. */
export const PRODUCT_SPIN_MAX_DPR = 1.5

/**
 * Kiinduló kamera: 3/4-es felülnézet (theta oldalra, phi felülről),
 * hogy a fotóhoz hasonló szögből induljon a körbeforgás.
 */
export const PRODUCT_SPIN_CAMERA_ORBIT = '40deg 55deg auto'

/** Kis, saját stúdió HDR (public/hdr). A beépített neutral lapos, ez ad kulcsfényt. */
export const PRODUCT_SPIN_ENVIRONMENT = '/hdr/studio-soft.hdr'

/** A fotók lágyak, nem filmesek: a neutral tone-map közelebb áll, mint az ACES. */
export const PRODUCT_SPIN_TONE_MAPPING = 'neutral'

export const PRODUCT_SPIN_EXPOSURE = '0.85'

export const PRODUCT_SPIN_SHADOW_INTENSITY = '1'

export const PRODUCT_SPIN_SHADOW_SOFTNESS = '0.8'

/** Matt PLA/PETG, karc és rétegtextúra nélkül. */
export const PRODUCT_SPIN_ROUGHNESS = 0.7

export const PRODUCT_SPIN_METALNESS = 0

export type ProductTurntable = {
  glbUrl: string
  /** sRGB hex a termékfotó színe. A néző lineáris baseColorFactorrá alakítja. */
  color: string
}

/**
 * A kulcs a termék slugja. A fájlnév és a szín a fotóból jön, nem a GLB-ből.
 * A vidra GLB-je egy anyag, a fotó is egy bézs filament (a sapka nem külön piros).
 */
const PRODUCT_TURNTABLE_ENTRIES: Record<string, { file: string; color: string }> = {
  '16-ferohelyes-aaa-elemtarto': { file: '16-ferohelyes-aaa-elemtarto.glb', color: '#e7dfd7' },
  geometrikusvaza: { file: 'geometrikus-vaza.glb', color: '#b6bca8' },
  'fali-sisaktarto': { file: 'fali-sisaktarto.glb', color: '#b6c6d5' },
  'mikulassapkas-karacsonyi-vidra': { file: 'mikulassapkas-karacsonyi-vidra.glb', color: '#dcbc9d' },
  'macskatal-allvany': { file: 'macskatal-allvany.glb', color: '#bac1ae' },
}

export function srgbChannelToLinear(channel: number): number {
  const s = channel / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** glTF baseColorFactor: lineáris RGB, alfa 1. Az alapszín sRGB hex. */
export function srgbHexToLinearRgba(hex: string): [number, number, number, number] {
  const raw = hex.trim().replace(/^#/, '')
  const n = Number.parseInt(raw, 16)
  return [
    srgbChannelToLinear((n >> 16) & 255),
    srgbChannelToLinear((n >> 8) & 255),
    srgbChannelToLinear(n & 255),
    1,
  ]
}

export function getProductTurntable(slug: string): ProductTurntable | null {
  const entry = PRODUCT_TURNTABLE_ENTRIES[slug]
  if (!entry) return null
  return {
    glbUrl: `${PRODUCT_GLB_CDN_ORIGIN}/${entry.file}`,
    color: entry.color,
  }
}

/** Radián / másodperc a model-viewer `rotation-per-second` attribútumához. */
export function spinRadiansPerSecond(turnMs: number = PRODUCT_SPIN_TURN_MS): number {
  if (turnMs <= 0) return 0
  return (Math.PI * 2) / (turnMs / 1000)
}
