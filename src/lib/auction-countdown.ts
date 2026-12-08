import type { Locale } from '@/i18n/locales'
import { getTranslations, t } from '@/i18n/translations'

const DAY_SEC = 24 * 60 * 60
const HOUR_SEC = 60 * 60
const MINUTE_SEC = 60

function unit(locale: Locale, n: number, oneKey: string, manyKey: string): string {
  const dict = getTranslations(locale)
  return t(dict, n === 1 ? oneKey : manyKey, { n })
}

/**
 * Cím melletti visszaszámláló.
 * 24 órától csak nap, 1–24 óra között óra és perc, 1 óra alatt perc és másodperc, 1 perc alatt csak másodperc.
 */
export function formatAuctionCountdown(endsAtMs: number, nowMs: number, locale: Locale = 'hu'): string {
  const dict = getTranslations(locale)
  const remainingMs = endsAtMs - nowMs
  if (!Number.isFinite(remainingMs) || remainingMs < 1000) {
    return t(dict, 'auction.detail.countdownExpired')
  }
  const totalSec = Math.floor(remainingMs / 1000)
  if (totalSec >= DAY_SEC) {
    return unit(locale, Math.floor(totalSec / DAY_SEC), 'auction.detail.countdownDay', 'auction.detail.countdownDays')
  }
  if (totalSec >= HOUR_SEC) {
    const hours = Math.floor(totalSec / HOUR_SEC)
    const minutes = Math.floor((totalSec % HOUR_SEC) / MINUTE_SEC)
    return `${unit(locale, hours, 'auction.detail.countdownHour', 'auction.detail.countdownHours')} ${unit(locale, minutes, 'auction.detail.countdownMinute', 'auction.detail.countdownMinutes')}`
  }
  if (totalSec >= MINUTE_SEC) {
    const minutes = Math.floor(totalSec / MINUTE_SEC)
    const seconds = totalSec % MINUTE_SEC
    return `${unit(locale, minutes, 'auction.detail.countdownMinute', 'auction.detail.countdownMinutes')} ${unit(locale, seconds, 'auction.detail.countdownSecond', 'auction.detail.countdownSeconds')}`
  }
  return unit(locale, totalSec, 'auction.detail.countdownSecond', 'auction.detail.countdownSeconds')
}

/** A szerver pontosan 60 másodpercet ad a meglévő lejárathoz. */
export function isOneMinuteExtension(previousEndsAtMs: number, nextEndsAtMs: number): boolean {
  const delta = nextEndsAtMs - previousEndsAtMs
  return delta >= 59_000 && delta <= 61_000
}
