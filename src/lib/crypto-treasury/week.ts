const BUDAPEST = 'Europe/Budapest'

type Ymd = { y: number; m: number; d: number }

function localParts(date: Date, timeZone: string): Ymd & { hour: number; weekdayMon0: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]))
  const wdMap: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    hour: Number(parts.hour),
    weekdayMon0: wdMap[parts.weekday] ?? 0,
  }
}

function addDays(ymd: Ymd, days: number): Ymd {
  const dt = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + days))
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }
}

/** Adott naptári nap 00:00:00 Budapest → UTC instant. */
export function budapestMidnightUtc(ymd: Ymd): Date {
  const guess = Date.UTC(ymd.y, ymd.m - 1, ymd.d, 0, 0, 0)
  for (let h = -4; h <= 2; h++) {
    const candidate = new Date(guess + h * 3_600_000)
    const p = localParts(candidate, BUDAPEST)
    if (p.y === ymd.y && p.m === ymd.m && p.d === ymd.d && p.hour === 0) return candidate
  }
  return new Date(guess - 2 * 3_600_000)
}

/** Europe/Budapest hétfő 00:00 – következő hétfő 00:00 (kizáró), UTC Date-ként. */
export function weekBoundsUtc(reference: Date = new Date()): { start: Date; end: Date } {
  const p = localParts(reference, BUDAPEST)
  const monday = addDays({ y: p.y, m: p.m, d: p.d }, -p.weekdayMon0)
  const nextMonday = addDays(monday, 7)
  return { start: budapestMidnightUtc(monday), end: budapestMidnightUtc(nextMonday) }
}

export function formatWeekLabel(start: Date, end: Date): { kezdetHelyi: string; vegeHelyiKizaro: string } {
  const fmt = (dt: Date) => {
    const p = localParts(dt, BUDAPEST)
    return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`
  }
  return { kezdetHelyi: fmt(start), vegeHelyiKizaro: fmt(end) }
}