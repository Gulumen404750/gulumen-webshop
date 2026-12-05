'use client'

import { useLocale } from '@/context/LocaleContext'

export function AuctionBetaBanner() {
  const { t } = useLocale()
  return (
    <div
      className="border-b border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-center text-xs sm:text-sm text-amber-950 dark:text-amber-100"
      role="status"
    >
      {t('auction.beta.banner')}
    </div>
  )
}