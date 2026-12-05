'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

export function AuctionComingSoonPage() {
  const { t } = useLocale()
  return (
    <div className="max-w-lg mx-auto text-center py-12 sm:py-20 space-y-6">
      <h1 className="font-heading text-3xl font-bold text-foreground">{t('auction.comingSoon.title')}</h1>
      <p className="text-muted text-sm sm:text-base leading-relaxed">{t('auction.comingSoon.body')}</p>
      <Link
        href="/shop"
        className="inline-flex rounded-2xl bg-sky-500 text-white font-semibold px-6 py-3 hover:bg-sky-400"
      >
        {t('auction.comingSoon.backToShop')}
      </Link>
    </div>
  )
}