'use client'

import { useLocale } from '@/context/LocaleContext'

export function AuctionBetaBanner() {
  const { t } = useLocale()
  return (
    <div
      className="border-b border-amber-500/30 bg-gradient-to-r from-amber-500/15 via-violet-500/10 to-amber-500/15 px-3 py-2.5 text-center text-xs sm:text-sm text-amber-950 dark:text-amber-100"
      role="status"
    >
      {t('auction.beta.banner')}
    </div>
  )
}