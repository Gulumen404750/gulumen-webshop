'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useLocale } from '@/context/LocaleContext'
import type { AuctionWatchlistItem } from '@/lib/auction-watchlist-resolve'
import { AuctionMoneyLine } from '@/components/auction/AuctionMoneyLine'

export function AuctionWatchlistSection() {
  const { t } = useLocale()
  const [items, setItems] = useState<AuctionWatchlistItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch('/api/me/auction/watchlist', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setItems(Array.isArray(data.items) ? data.items : [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <p className="text-muted text-sm">{t('common.loading')}</p>
  if (items.length === 0) {
    return (
      <p className="text-muted text-sm">
        {t('wishlist.auctionEmpty')}{' '}
        <Link href="/auction/search" className="text-violet-600 underline">
          {t('auction.cta.browse')}
        </Link>
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((item) => (
        <li key={item.listingId} className="rounded-xl border border-violet-500/20 overflow-hidden">
          <Link href={`/auction/${item.listingId}`} className="flex gap-3 p-3 hover:bg-violet-500/5">
            <div className="relative w-20 h-20 shrink-0 rounded-lg overflow-hidden bg-[var(--border)]">
              <Image
                src={item.coverImage || '/icon.png'}
                alt=""
                fill
                className="object-cover"
                unoptimized
              />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-sm line-clamp-2">{item.title}</p>
              <p className="text-xs text-muted mt-1">
                <AuctionMoneyLine
                  amountMinor={item.currentPriceHuf || item.startPriceHuf}
                  currency={item.currency}
                />
              </p>
              <p className="text-xs text-muted">{item.status}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}