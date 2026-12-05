'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

export function AuctionOutletBetaNotice() {
  const { t } = useLocale()
  return (
    <div className="mb-4 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
      <p>{t('auction.beta.outletNotice')}</p>
      <p className="mt-2 text-xs text-muted">
        <Link href="/shop/outlet" className="text-violet-600 dark:text-violet-400 underline">
          {t('auction.beta.outletShopLink')}
        </Link>
      </p>
    </div>
  )
}