'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

export function AuctionHero() {
  const { t } = useLocale()
  return (
    <section className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-900/90 via-indigo-950/80 to-slate-950 px-6 py-10 sm:py-14 dark:from-violet-950 dark:via-[var(--card-bg)] dark:to-black/50">
      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" aria-hidden />
      <p className="text-violet-200 text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase mb-3">Gulumen Auction</p>
      <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-white max-w-2xl leading-tight">
        {t('auction.hero.title')}
      </h1>
      <p className="text-violet-100/90 mt-4 max-w-xl text-sm sm:text-base leading-relaxed">{t('auction.hero.subtitle')}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/auction/search"
          className="rounded-2xl bg-white text-violet-900 px-6 py-3 text-sm font-bold hover:bg-violet-50 shadow-lg shadow-violet-900/30 transition-colors"
        >
          {t('auction.cta.browse')}
        </Link>
        <Link
          href="/auction/create?new=1"
          className="rounded-2xl border-2 border-white/40 text-white px-6 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
        >
          {t('auction.cta.sell')}
        </Link>
      </div>
    </section>
  )
}