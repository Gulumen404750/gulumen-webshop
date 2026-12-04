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

/** Matt PLA/PETG. A GLB alapszíne megmarad. */
export const PRODUCT_SPIN_ROUGHNESS = 0.7

export const PRODUCT_SPIN_METALNESS = 0

export type ProductTurntable = {
  glbUrl: string
}

/** A HEAD-del ellenőrzött fájlnevek. A kulcs a termék slugja; a fájlnév ettől eltérhet. */
const PRODUCT_TURNTABLE_FILES: Record<string, string> = {
  '16-ferohelyes-aaa-elemtarto': '16-ferohelyes-aaa-elemtarto.glb',
  geometrikusvaza: 'geometrikus-vaza.glb',
  'fali-sisaktarto': 'fali-sisaktarto.glb',
  'mikulassapkas-karacsonyi-vidra': 'mikulassapkas-karacsonyi-vidra.glb',
  'macskatal-allvany': 'macskatal-allvany.glb',
}

const PRODUCT_TURNTABLES: Record<string, string> = Object.fromEntries(
  Object.entries(PRODUCT_TURNTABLE_FILES).map(([slug, file]) => [
    slug,
    `${PRODUCT_GLB_CDN_ORIGIN}/${file}`,
  ])
)

export function getProductTurntable(slug: string): ProductTurntable | null {
  const glbUrl = PRODUCT_TURNTABLES[slug]
  return glbUrl ? { glbUrl } : null
}

/** Radián / másodperc a model-viewer `rotation-per-second` attribútumához. */
export function spinRadiansPerSecond(turnMs: number = PRODUCT_SPIN_TURN_MS): number {
  if (turnMs <= 0) return 0
  return (Math.PI * 2) / (turnMs / 1000)
}
