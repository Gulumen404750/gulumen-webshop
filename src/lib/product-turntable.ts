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

export type ProductTurntable = {
  glbUrl: string
}

/** A HEAD-del ellenőrzött fájlnevek: `<slug>.glb`. */
const PRODUCT_TURNTABLE_SLUGS = [
  '16-ferohelyes-aaa-elemtarto',
  'geometrikus-vaza',
  'fali-sisaktarto',
  'mikulassapkas-karacsonyi-vidra',
  'macskatal-allvany',
] as const

const PRODUCT_TURNTABLES: Record<string, string> = Object.fromEntries(
  PRODUCT_TURNTABLE_SLUGS.map((slug) => [slug, `${PRODUCT_GLB_CDN_ORIGIN}/${slug}.glb`])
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
