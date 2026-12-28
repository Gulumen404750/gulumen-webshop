export type LikesState = { counts: Record<string, number>; liked: Record<string, boolean> }

function toCount(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0
}

/**
 * A közös lekérés válasza. Amit a vásárló a kérés indulása óta kedvelt vagy visszavont
 * (`changedIds`), azt a korábban elindult válasz nem írhatja vissza a régi értékre.
 */
export function mergeLikesResponse(
  prev: LikesState,
  ids: string[],
  data: { counts: Record<string, unknown>; likedIds?: unknown },
  changedIds: ReadonlySet<string>
): LikesState {
  const likedIds = new Set(Array.isArray(data.likedIds) ? data.likedIds : [])
  const counts = { ...prev.counts }
  const liked = { ...prev.liked }
  for (const id of ids) {
    if (changedIds.has(id)) continue
    counts[id] = toCount(data.counts[id])
    liked[id] = likedIds.has(id)
  }
  return { counts, liked }
}

/** Sikeres kedvelés: a szerver friss száma kerül a közös tárolóba. */
export function recordLike(
  prev: LikesState,
  id: string,
  next: { likesCount?: number; liked?: boolean }
): LikesState {
  return {
    counts:
      typeof next.likesCount === 'number' && Number.isFinite(next.likesCount)
        ? { ...prev.counts, [id]: toCount(next.likesCount) }
        : prev.counts,
    liked: typeof next.liked === 'boolean' ? { ...prev.liked, [id]: next.liked } : prev.liked,
  }
}
