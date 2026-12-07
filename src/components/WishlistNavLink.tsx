'use client'

import Link from 'next/link'
import { useWishlist } from '@/context/WishlistContext'
import { useLocale } from '@/context/LocaleContext'
import { useAuth } from '@/context/AuthContext'
import { useAuctionWatchlist } from '@/hooks/useAuctionWatchlist'
import { wishlistPageHref, type WishlistPageTab } from '@/lib/wishlist-page-tabs'

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
      />
    </svg>
  )
}

type Props = {
  className?: string
  onNavigate?: () => void
  /** Melyik Kedvencek fül nyíljon meg. */
  tab?: WishlistPageTab
}

export function WishlistNavLink({ className, onNavigate, tab = 'shop' }: Props) {
  const { t } = useLocale()
  const { isLoggedIn } = useAuth()
  const { count: shopCount, isLoading: shopLoading } = useWishlist()
  const { count: auctionCount, isLoading: auctionLoading } = useAuctionWatchlist(
    tab === 'auction' && isLoggedIn
  )
  const count = tab === 'auction' ? auctionCount : shopCount
  const isLoading = tab === 'auction' ? auctionLoading : shopLoading
  const showBadge = isLoggedIn && count > 0 && !isLoading

  return (
    <Link
      href={wishlistPageHref(tab)}
      className={className}
      aria-label={t('wishlist.title')}
      onClick={onNavigate}
    >
      <span className="relative inline-flex">
        <HeartIcon className="w-5 h-5" />
        {showBadge && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[1.1rem] h-[1.1rem] px-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </span>
    </Link>
  )
}