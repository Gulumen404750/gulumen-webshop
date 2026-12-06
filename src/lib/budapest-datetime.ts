const BUDAPEST = 'Europe/Budapest'

export type BudapestWallClock = {
  y: number
  m: number
  d: number
  hour: number
  minute: number
}

function wallFromParts(parts: Record<string, string>): BudapestWallClock {
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

export function utcDateToBudapestWall(date: Date): BudapestWallClock {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: BUDAPEST,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]))
  const clock = wallFromParts(parts)
  if (clock.hour === 24) clock.hour = 0
  return clock
}

export function utcIsoToBudapestFields(iso: string | null | undefined): {
  date: string
  hour: string
  minute: string
} | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const w = utcDateToBudapestWall(date)
  return {
    date: `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}`,
    hour: String(w.hour).padStart(2, '0'),
    minute: String(w.minute).padStart(2, '0'),
  }
}

function parseDateYmd(date: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (!Number.isFinite(y) || mo < 1 || mo > 12 || d < 1 || d > 31) return null
  return { y, m: mo, d }
}

/** Megadott budapesti falióra → UTC instant (téli/nyári időszámítás). */
export function budapestWallClockToUtc(wall: BudapestWallClock): Date {
  const guess = Date.UTC(wall.y, wall.m - 1, wall.d, wall.hour, wall.minute, 0)
  for (let deltaHours = -6; deltaHours <= 6; deltaHours++) {
    const candidate = new Date(guess - deltaHours * 3_600_000)
    const p = utcDateToBudapestWall(candidate)
    if (
      p.y === wall.y &&
      p.m === wall.m &&
      p.d === wall.d &&
      p.hour === wall.hour &&
      p.minute === wall.minute
    ) {
      return candidate
    }
  }
  return new Date(guess - 2 * 3_600_000)
}

export function budapestFieldsToUtcIso(
  date: string,
  hourStr: string,
  minuteStr: string
): { ok: true; iso: string } | { ok: false; error: string } {
  const ymd = parseDateYmd(date)
  if (!ymd) return { ok: false, error: 'Érvénytelen dátum (ÉÉÉÉ-HH-NN).' }
  const hour = Number.parseInt(hourStr, 10)
  const minute = Number.parseInt(minuteStr, 10)
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
    return { ok: false, error: 'Az óra 0 és 23 között legyen.' }
  }
  if (!Number.isFinite(minute) || minute < 0 || minute > 59) {
    return { ok: false, error: 'A perc 0 és 59 között legyen.' }
  }
  const utc = budapestWallClockToUtc({ ...ymd, hour, minute })
  return { ok: true, iso: utc.toISOString() }
}

export function formatBudapestDateTimeLabel(iso: string | null | undefined): string {
  const f = utcIsoToBudapestFields(iso)
  if (!f) return '—'
  return `${f.date} ${f.hour}:${f.minute} (Budapest)`
}

export const BUDAPEST_TIMEZONE_LABEL = 'Europe/Budapest'