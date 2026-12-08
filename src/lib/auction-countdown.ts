/** Hátralévő idő a cím melletti órához. 80 mp → 1:20, 61 mp → 1:01, 20 mp → 0:20. */
export function formatAuctionCountdown(endsAtMs: number, nowMs: number): string {
  const remainingMs = Math.max(0, endsAtMs - nowMs)
  const totalSec = Math.floor(remainingMs / 1000)
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const ss = String(seconds).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`
  return `${minutes}:${ss}`
}

/** A szerver pontosan 60 másodpercet ad a meglévő lejárathoz. */
export function isOneMinuteExtension(previousEndsAtMs: number, nextEndsAtMs: number): boolean {
  const delta = nextEndsAtMs - previousEndsAtMs
  return delta >= 59_000 && delta <= 61_000
}
