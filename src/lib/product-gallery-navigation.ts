export type GallerySelection = 'model' | number

/** Gallery arrows and photo-swipes cycle through stills, then the model, never execute AR. */
export function nextGallerySelection(current: GallerySelection, direction: -1 | 1, photoCount: number, hasModel: boolean): GallerySelection | null {
  const total = photoCount + (hasModel ? 1 : 0)
  if (total <= 0) return null
  const index = current === 'model' && hasModel ? photoCount : current === 'model' ? 0 : Math.max(0, Math.min(current, photoCount - 1))
  const next = (index + direction + total) % total
  return hasModel && next === photoCount ? 'model' : next
}

/** A horizontal one-finger motion is intentional only if it dominates vertical scroll. */
export function gallerySwipeDirection(dx: number, dy: number): -1 | 1 | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dx) < 45 || Math.abs(dx) < 1.35 * Math.abs(dy)) return null
  return dx < 0 ? 1 : -1
}
