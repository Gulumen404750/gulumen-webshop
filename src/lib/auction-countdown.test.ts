import { describe, expect, it } from 'vitest'
import { formatAuctionCountdown, isOneMinuteExtension } from '@/lib/auction-countdown'

describe('auction countdown display', () => {
  const ends = Date.parse('2026-12-10T12:00:00.000Z')

  it('uses days from 24 hours, hours and minutes until then, then minutes and seconds, then seconds', () => {
    expect(formatAuctionCountdown(ends, ends - 6 * 24 * 60 * 60 * 1000)).toBe('6 nap')
    expect(formatAuctionCountdown(ends, ends - 24 * 60 * 60 * 1000)).toBe('1 nap')
    expect(formatAuctionCountdown(ends, ends - (24 * 60 * 60 * 1000 - 1000))).toBe('23 óra 59 perc')
    expect(formatAuctionCountdown(ends, ends - (60 * 60 * 1000 + 12 * 60 * 1000))).toBe('1 óra 12 perc')
    expect(formatAuctionCountdown(ends, ends - 60 * 60 * 1000)).toBe('1 óra 0 perc')
    expect(formatAuctionCountdown(ends, ends - (40 * 60 * 1000 + 18 * 1000))).toBe('40 perc 18 mp')
    expect(formatAuctionCountdown(ends, ends - 60 * 1000)).toBe('1 perc 0 mp')
    expect(formatAuctionCountdown(ends, ends - 38 * 1000)).toBe('38 mp')
    expect(formatAuctionCountdown(ends, ends - 61_000)).toBe('1 perc 1 mp')
    expect(formatAuctionCountdown(ends, ends - 20_000)).toBe('20 mp')
    expect(formatAuctionCountdown(ends + 60_000, ends - 20_000)).toBe('1 perc 20 mp')
  })

  it('says expired at the end and follows the page language', () => {
    expect(formatAuctionCountdown(ends, ends)).toBe('Lejárt')
    expect(formatAuctionCountdown(ends, ends + 5_000)).toBe('Lejárt')
    expect(formatAuctionCountdown(ends, ends - 6 * 24 * 60 * 60 * 1000, 'en')).toBe('6 days')
    expect(formatAuctionCountdown(ends, ends - 24 * 60 * 60 * 1000, 'en')).toBe('1 day')
    expect(formatAuctionCountdown(ends, ends - (60 * 60 * 1000 + 12 * 60 * 1000), 'de')).toBe(
      '1 Stunde 12 Minuten'
    )
    expect(formatAuctionCountdown(ends, ends - (40 * 60 * 1000 + 18 * 1000), 'ro')).toBe(
      '40 minute 18 secunde'
    )
    expect(formatAuctionCountdown(ends, ends - 38 * 1000, 'en')).toBe('38 seconds')
    expect(formatAuctionCountdown(ends, ends, 'de')).toBe('Abgelaufen')
  })

  it('detects a single +60s extension', () => {
    expect(isOneMinuteExtension(ends, ends + 60_000)).toBe(true)
    expect(isOneMinuteExtension(ends, ends + 120_000)).toBe(false)
    expect(isOneMinuteExtension(ends, ends)).toBe(false)
  })
})
