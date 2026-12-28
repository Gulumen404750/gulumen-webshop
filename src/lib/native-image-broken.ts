/** A kép már lefutott, de nincs pixele: 404 / decode hiba, gyakran hidratálás előtt. */
export function nativeImageAlreadyBroken(img: HTMLImageElement | null): boolean {
  if (!img || !img.complete || img.naturalWidth > 0) return false
  return Boolean(img.currentSrc || img.getAttribute('src') || img.getAttribute('srcset'))
}
