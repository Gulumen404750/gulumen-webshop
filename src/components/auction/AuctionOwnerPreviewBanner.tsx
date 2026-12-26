'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

export function AuctionOwnerPreviewBanner() {
  const { t } = useLocale()
  return (
    <Link
      href="/auction"
      className="mb-4 block rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
      role="status"
    >
      {t('auction.ownerPreviewBanner')}
    </Link>
  )
}