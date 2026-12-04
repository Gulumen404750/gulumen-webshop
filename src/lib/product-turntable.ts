/**
 * Termékforgó. A GLB / model-viewer út ki van kapcsolva (PRODUCT_SPIN_ENABLED).
 * Az öt egydarabos termék looping videója: slug → Bunny turntable/spin.webm + spin.mp4.
 * Nincs adatbázis. Új termék: egy sor a slug listában.
 */

export const PRODUCT_GLB_CDN_ORIGIN = 'https://gulumen.b-cdn.net/3d-modellek'

/**
 * A 3D-forgó ki van kapcsolva: a kártya és a termékoldal a stúdiófotót mutatja.
 * A térkép és a néző megmarad; true-ra állítva újra él.
 */
export const PRODUCT_SPIN_ENABLED = false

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
  if (!PRODUCT_SPIN_ENABLED) return null
  const glbUrl = PRODUCT_TURNTABLES[slug]
  return glbUrl ? { glbUrl } : null
}

/** Radián / másodperc a model-viewer `rotation-per-second` attribútumához. */
export function spinRadiansPerSecond(turnMs: number = PRODUCT_SPIN_TURN_MS): number {
  if (turnMs <= 0) return 0
  return (Math.PI * 2) / (turnMs / 1000)
}

export type ProductSpinVideo = {
  webmUrl: string
  mp4Url: string
}

const PRODUCT_SPIN_VIDEO_SLUGS = [
  '16-ferohelyes-aaa-elemtarto',
  'geometrikusvaza',
  'fali-sisaktarto',
  'mikulassapkas-karacsonyi-vidra',
  'macskatal-allvany',
] as const

const PRODUCT_SPIN_VIDEOS: Record<string, ProductSpinVideo> = Object.fromEntries(
  PRODUCT_SPIN_VIDEO_SLUGS.map((slug) => {
    const base = `https://gulumen.b-cdn.net/turntable/${slug}`
    return [slug, { webmUrl: `${base}/spin.webm`, mp4Url: `${base}/spin.mp4` }]
  })
)

export function getProductSpinVideo(slug: string): ProductSpinVideo | null {
  return PRODUCT_SPIN_VIDEOS[slug] ?? null
}
