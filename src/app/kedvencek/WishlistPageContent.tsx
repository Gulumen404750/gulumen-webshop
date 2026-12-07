'use client'

import { useCallback, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ProductCard } from '@/components/ProductCard'
import { ProductStaggerItem } from '@/components/ProductStaggerItem'
import { LuckySpinPanel } from '@/components/LuckySpinPanel'
import { WishlistEmptyState } from '@/components/empty-states/WishlistEmptyState'
import { AuctionWatchlistSection } from '@/components/auction/AuctionWatchlistSection'
import { useWishlist } from '@/context/WishlistContext'
import { useLocale } from '@/context/LocaleContext'
import { useAuth } from '@/context/AuthContext'
import { parseWishlistPageTab, type WishlistPageTab } from '@/lib/wishlist-page-tabs'

export function WishlistPageContent() {
  const { t } = useLocale()
  const { isLoggedIn, authChecked } = useAuth()
  const { products, productIds, availabilityByProductId, isLoading, syncFavorites } = useWishlist()
  const searchParams = useSearchParams()
  const router = useRouter()
  const tab = parseWishlistPageTab(searchParams.get('tab'))

  useEffect(() => {
    syncFavorites()
  }, [syncFavorites])

  const selectTab = useCallback(
    (next: WishlistPageTab) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', next)
      router.replace(`/kedvencek?${params.toString()}`, { scroll: false })
    },
    [router, searchParams]
  )

  const showInitialLoading = !authChecked || (isLoading && productIds.length === 0)
  const showEmpty = authChecked && isLoggedIn && !isLoading && productIds.length === 0

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-2xl font-bold text-foreground mb-4">{t('wishlist.title')}</h1>

      <div className="flex gap-2 mb-6 p-1 rounded-xl bg-[var(--border)]/40 w-full max-w-md">
        <button
          type="button"
          className={`flex-1 py-2 text-sm font-medium rounded-lg ${tab === 'shop' ? 'bg-[var(--background)] shadow' : 'text-muted'}`}
          onClick={() => selectTab('shop')}
        >
          {t('wishlist.tabShop')}
        </button>
        <button
          type="button"
          className={`flex-1 py-2 text-sm font-medium rounded-lg ${tab === 'auction' ? 'bg-[var(--background)] shadow' : 'text-muted'}`}
          onClick={() => selectTab('auction')}
        >
          {t('wishlist.tabAuction')}
        </button>
      </div>

      {!authChecked ? (
        <p className="text-muted mb-4">{t('common.loading')}</p>
      ) : !isLoggedIn ? (
        <p className="text-muted mb-4">{t('wishlist.loginRequired')}</p>
      ) : tab === 'auction' ? (
        <AuctionWatchlistSection />
      ) : (
        <>
          <LuckySpinPanel />
          {showInitialLoading ? (
            <p className="text-muted mb-4">{t('common.loading')}</p>
          ) : showEmpty ? (
            <WishlistEmptyState />
          ) : (
            <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {productIds.map((id, i) => {
                const product = products.find((p) => p.id === id)
                if (!product) return null
                const avail = availabilityByProductId[id] ?? 'available'
                return (
                  <ProductStaggerItem key={id} index={i}>
                    <ProductCard
                      product={product}
                      priority={i < 4}
                      wishlistAvailability={avail === 'unavailable' ? 'unavailable' : undefined}
                    />
                  </ProductStaggerItem>
                )
              })}
            </div>
          )}
          {!showEmpty && (
            <Link href="/termekek" className="inline-block mt-6 text-accent font-medium hover:underline">
              {t('buttons.browseProducts')}
            </Link>
          )}
        </>
      )}
    </div>
  )
}