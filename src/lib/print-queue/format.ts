export function formatDurationHu(totalMinutes: number): string {
  const m = Math.max(0, Math.floor(totalMinutes))
  const hours = Math.floor(m / 60)
  const mins = m % 60
  if (hours > 0 && mins > 0) return `${hours} óra ${mins} perc`
  if (hours > 0) return `${hours} óra`
  return `${mins} perc`
}

/** Eltelt idő magyarul: „6 óra 14 perce”. */
export function formatElapsedHu(fromMs: number, nowMs: number): string {
  const minutes = Math.max(0, Math.floor((nowMs - fromMs) / 60_000))
  if (minutes < 1) return 'kevesebb mint 1 perce'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0 && mins > 0) return `${hours} óra ${mins} perce`
  if (hours > 0) return `${hours} órája`
  return `${mins} perce`
}

/** Hátralévő nyomtatási idő; negatív esetén „késésben”. */
export function formatRemainingPrintHu(
  startedAtMs: number,
  estimatedMinutes: number,
  nowMs: number
): { label: string; overdue: boolean } {
  const endMs = startedAtMs + estimatedMinutes * 60_000
  const diffMin = Math.floor((endMs - nowMs) / 60_000)
  if (diffMin >= 0) {
    return { label: `${formatDurationHu(diffMin)} van hátra`, overdue: false }
  }
  return {
    label: `${formatDurationHu(-diffMin)} késésben a becsléshez képest`,
    overdue: true,
  }
}