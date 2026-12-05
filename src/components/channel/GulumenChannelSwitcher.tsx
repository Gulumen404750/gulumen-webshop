'use client'

import Link from 'next/link'
import { ShoppingBag, Gavel } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { auctionHomeHref, shopHomeHref, type SalesChannel } from '@/lib/sales-channel'

type Props = {
  active: SalesChannel
  className?: string
}

export function GulumenChannelSwitcher({ active, className = '' }: Props) {
  const { t } = useLocale()
  const shopActive = active === 'shop'

  return (
    <div
      className={`inline-flex w-full max-w-md rounded-2xl bg-[var(--border)]/60 p-1 shadow-inner ${className}`}
      role="tablist"
      aria-label={t('channelSwitcher.aria')}
    >
      <Link
        href={shopHomeHref()}
        role="tab"
        aria-selected={shopActive}
        className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-200 ${
          shopActive
            ? 'bg-sky-500 text-white shadow-md scale-[1.02]'
            : 'text-muted hover:text-foreground'
        }`}
      >
        <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden />
        <span className="uppercase tracking-wide">{t('channelSwitcher.webshop')}</span>
      </Link>
      <Link
        href={auctionHomeHref()}
        role="tab"
        aria-selected={!shopActive}
        className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-200 ${
          !shopActive
            ? 'bg-violet-600 text-white shadow-md scale-[1.02]'
            : 'text-muted hover:text-foreground'
        }`}
      >
        <Gavel className="w-4 h-4 shrink-0" aria-hidden />
        <span className="uppercase tracking-wide">{t('channelSwitcher.auction')}</span>
      </Link>
    </div>
  )
}