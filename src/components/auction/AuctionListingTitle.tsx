'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'
import { formatAuctionCountdown, isOneMinuteExtension } from '@/lib/auction-countdown'
import { useAuctionListingLive } from '@/components/auction/AuctionListingLiveProvider'

export function AuctionListingTitle({ title, showClock }: { title: string; showClock: boolean }) {
  const { t, locale } = useLocale()
  const { live } = useAuctionListingLive()
  const [now, setNow] = useState(() => Date.now())
  const [notice, setNotice] = useState(false)
  const endsAtMs = new Date(live.endsAt).getTime()

  useEffect(() => {
    if (!showClock) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [showClock])

  useEffect(() => {
    if (!showClock) return
    const previous = Number(sessionStorage.getItem(`gulumen-auction-ends-${live.listingId}`) ?? '')
    if (Number.isFinite(previous) && isOneMinuteExtension(previous, endsAtMs)) {
      setNotice(true)
      const hide = window.setTimeout(() => setNotice(false), 8000)
      sessionStorage.setItem(`gulumen-auction-ends-${live.listingId}`, String(endsAtMs))
      return () => window.clearTimeout(hide)
    }
    sessionStorage.setItem(`gulumen-auction-ends-${live.listingId}`, String(endsAtMs))
  }, [endsAtMs, live.listingId, showClock])

  const remaining = formatAuctionCountdown(endsAtMs, now, locale)

  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <h1 className="min-w-0 font-heading text-2xl font-bold text-foreground">{title}</h1>
      {showClock && (
        <div className="flex flex-wrap items-center gap-2">
          <p
            className="max-w-full rounded-xl bg-violet-600 px-3 py-1.5 text-sm font-bold leading-snug text-white shadow-sm sm:text-lg"
            aria-live="polite"
            data-testid="auction-countdown"
          >
            {remaining}
          </p>
          {notice && (
            <p className="text-sm font-semibold text-violet-700 dark:text-violet-300" role="status">
              {t('auction.detail.extendedOneMinute')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
