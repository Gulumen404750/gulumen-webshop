import { describe, expect, it } from 'vitest'
import { formatAuctionCountdown, isOneMinuteExtension } from '@/lib/auction-countdown'

describe('auction countdown display', () => {
  const ends = Date.parse('2026-12-10T12:00:00.000Z')

  it('shows 1:01, 0:20 and 1:20', () => {
    expect(formatAuctionCountdown(ends, ends - 61_000)).toBe('1:01')
    expect(formatAuctionCountdown(ends, ends - 20_000)).toBe('0:20')
    expect(formatAuctionCountdown(ends + 60_000, ends - 20_000)).toBe('1:20')
  })

  it('detects a single +60s extension', () => {
    expect(isOneMinuteExtension(ends, ends + 60_000)).toBe(true)
    expect(isOneMinuteExtension(ends, ends + 120_000)).toBe(false)
    expect(isOneMinuteExtension(ends, ends)).toBe(false)
  })
})
