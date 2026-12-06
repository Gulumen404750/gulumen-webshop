import { describe, expect, it } from 'vitest'
import {
  budapestFieldsToUtcIso,
  budapestWallClockToUtc,
  utcDateToBudapestWall,
  utcIsoToBudapestFields,
} from '@/lib/budapest-datetime'

describe('budapest-datetime', () => {
  it('winter CET: local noon round-trips', () => {
    const utc = budapestWallClockToUtc({ y: 2026, m: 1, d: 15, hour: 12, minute: 30 })
    expect(utc.toISOString()).toBe('2026-01-15T11:30:00.000Z')
    const back = utcIsoToBudapestFields(utc.toISOString())
    expect(back).toEqual({ date: '2026-01-15', hour: '12', minute: '30' })
  })

  it('summer CEST: local noon round-trips', () => {
    const utc = budapestWallClockToUtc({ y: 2026, m: 7, d: 15, hour: 12, minute: 30 })
    expect(utc.toISOString()).toBe('2026-07-15T10:30:00.000Z')
    const back = utcIsoToBudapestFields(utc.toISOString())
    expect(back).toEqual({ date: '2026-07-15', hour: '12', minute: '30' })
  })

  it('fields parser matches wall clock helper', () => {
    const parsed = budapestFieldsToUtcIso('2026-01-15', '08', '05')
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const w = utcDateToBudapestWall(new Date(parsed.iso))
    expect(w.hour).toBe(8)
    expect(w.minute).toBe(5)
  })
})