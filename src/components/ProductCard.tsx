'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import type { Product } from '@/lib/data'
import { getSourcingDealStatus, getProductName, getDisplayStock, isUnlimitedStock } from '@/lib/data'
import { SafeProductImage } from '@/components/SafeProductImage'
import { cdnCardUrl } from '@/lib/cdn'
import { getGalleryImagesForColor } from '@/lib/filamentColors'
import { SourcingDealCardCountdown } from '@/components/SourcingDealCardCountdown'
import { SaleCountdown } from '@/components/SaleCountdown'
import { SoldImpactOverlay } from '@/components/SoldImpactOverlay'
import { getSaleDiscountPercent } from '@/lib/storefront-config'
import { useSaleActive } from '@/hooks/useSaleActive'
import { useProductLikeToggle, likeFetchOpts } from '@/hooks/useProductLikeToggle'
import { useLocale } from '@/context/LocaleContext'
import { useAuth } from '@/context/AuthContext'
import { StorefrontPrice } from '@/components/StorefrontPrice'
import { useToast } from '@/context/ToastContext'
import { useWishlist } from '@/context/WishlistContext'
import { Lock } from 'lucide-react'
import { buildProductImageAlt } from '@/lib/product-image-alt'
import { ProductInteractiveMedia } from '@/components/ProductInteractiveMedia'
import { verifiedProductCamera, productCardPreviewColor } from '@/lib/product-3d-preview'
import { useProductCard3DHover } from '@/hooks/useProductCard3DHover'

/** Elérhető készlet: stock = product.stock (getDisplayStock); sourcing_deal = maxOrders - ordersCount (0 ha nem vehető). serverNow = hydration egyezés listán. */
function getAvailableStock(product: Product, serverNow?: number): number {
  if (product.type === 'sourcing_deal') {
    const now = serverNow != null ? new Date(serverNow) : new Date()
    const status = getSourcingDealStatus(product, now, product.ordersCount)
    if (status === 'sale' && product.maxOrders != null) {
      return Math.max(0, product.maxOrders - (product.ordersCount ?? 0))
    }
    return 0
  }
  return getDisplayStock(product)
}

function SourcingDealBadge({
  product,
  t,
  serverNow,
}: {
  product: Product
  t: (k: string) => string
  serverNow?: number
}) {
  if (product.type !== 'sourcing_deal') return null
  const now = serverNow != null ? new Date(serverNow) : new Date()
  const status = getSourcingDealStatus(product, now, product.ordersCount)
  const labels: Record<string, string> = {
    preview: t('status.badgePreview'),
    sale: t('status.badgeSale'),
    soldout: t('status.badgeSoldout'),
    closed: t('status.badgeClosed'),
  }
  const label = status ? labels[status] : t('status.badgeSoon')
  const bg = !status ? 'bg-muted' : status === 'sale' ? 'bg-accent' : status === 'preview' ? 'bg-amber-500' : 'bg-muted'
  return (
    <span className={`absolute top-3 left-3 px-2 py-1 text-xs font-medium ${bg} text-white rounded`}>
      {label}
    </span>
  )
}

const showLikesForProduct = (product: Product): boolean => {
  const type = product.type ?? 'stock'
  return type === 'stock' || type === 'sourcing_deal'
}

export function ProductCard({
  product,
  sourcingListMode,
  serverNow,
  expiredListMode,
  showSoldImpact,
  onExpired,
  priority,
  wishlistAvailability,
}: {
  product: Product
  sourcingListMode?: boolean
  serverNow?: number
  /** Lejárt termékek oldal: mindig "Hamarosan archiválásra kerül", nincs visszaszámláló. */
  expiredListMode?: boolean
  /** Elkelt/lejárt: kalapácsütés animáció a kép fölött. */
  showSoldImpact?: boolean
  /** Ha a visszaszámláló lejár (closed/soldout), egyszer meghívódik – lista elrejtheti a kártyát. */
  onExpired?: (productId: string) => void
  /** Első viewport képek: eager load (iOS lazy+absolute bug elkerülése). */
  priority?: boolean
  /** Kedvencek oldal: átmeneti készlethiány jelzés. */
  wishlistAvailability?: 'available' | 'unavailable'
}) {
  const { t, locale } = useLocale()
  const { userId } = useAuth()
  const { toast } = useToast()
  const { isInWishlist, applyOptimisticToggle } = useWishlist()

  /** Szív állapot: globális wishlist – nem helyi useState (Vissza gomb / remount után is helyes). */
  const isFavorite = isInWishlist(product.id)
  const [likesCount, setLikesCount] = useState(() => Math.max(0, product.likesCount ?? 0))
  const [likePulse, setLikePulse] = useState(false)
  const [pointLimitReached, setPointLimitReached] = useState(false)
  const showLikes = showLikesForProduct(product)
  const availableStock = getAvailableStock(product, serverNow)
  const showFomoBadge =
    showLikes &&
    likesCount > 20 &&
    !isUnlimitedStock(product) &&
    availableStock > 0 &&
    availableStock < 10

  const onUnauthorized = useCallback(() => {
    toast(t('wishlist.loginRequired'))
  }, [toast, t])

  const { toggle, isToggling, shouldIgnoreExternalCount, canAcceptExternalLike } = useProductLikeToggle({
    product,
    userId,
    isFavorite,
    likesCount,
    setLikesCount,
    onUnauthorized,
    onPointLimit: setPointLimitReached,
  })

  // Publikus likesCount + pontlimit API-ból; liked státusz a globális store-ból jön
  useEffect(() => {
    if (!showLikes) return
    let cancelled = false
    fetch(`/api/products/${product.id}/like`, likeFetchOpts)
      .then((r) => r.ok && r.json())
      .then((data) => {
        if (cancelled || !data) return
        // Ne írjuk felül a számlálót, ha épp toggle POST fut (mobil race).
        if (!shouldIgnoreExternalCount() && typeof data.likesCount === 'number' && Number.isFinite(data.likesCount)) {
          setLikesCount(Math.max(0, Math.floor(data.likesCount)))
        }
        // Ha a szerver liked=true, de a store még nem tudja (hideg betöltés), szinkronizálunk
        if (canAcceptExternalLike(data?.liked === true)) {
          applyOptimisticToggle(product, true)
        }
        if (typeof data?.pointLimitReached === 'boolean') setPointLimitReached(data.pointLimitReached)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // favoriteIds változásakor ne spammeljük az API-t – csak termékváltáskor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id, showLikes])

  const onWishlistLikeClick = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setLikePulse(true)
      setTimeout(() => setLikePulse(false), 400)
      toggle(e)
    },
    [toggle]
  )

  const saleActive = useSaleActive(product)
  const priceHuf = saleActive && product.discountPriceHuf ? product.discountPriceHuf : product.priceHuf
  const hasDiscount = saleActive && !!product.discountPriceHuf
  const salePercent = saleActive ? getSaleDiscountPercent(product) : null
  const previewColor = productCardPreviewColor(product)
  const colorPhoto = previewColor?.images[0]
  const rawPoster = colorPhoto || product.image || getGalleryImagesForColor(product)[0] || ''
  const imageSrc = cdnCardUrl(rawPoster)
  const cardHref = `/termek/${product.slug}${colorPhoto && previewColor ? `?color=${encodeURIComponent(previewColor.hex)}` : ''}`
  const preview = useProductCard3DHover(Boolean(verifiedProductCamera(product, rawPoster, previewColor?.hex)) && !showSoldImpact && wishlistAvailability !== 'unavailable')
  const displayName = getProductName(product, locale)
  const cardAlt = buildProductImageAlt(displayName, { context: 'card' })
  const likesGlow = likesCount > 25 ? 'product-likes-glow-strong' : likesCount > 10 ? 'product-likes-glow' : ''

  return (
    <Link
      href={cardHref}
      className={`group block min-w-0 w-full ${showSoldImpact ? 'pointer-events-none sold-impact-card-wrapper' : ''}`}
      aria-disabled={showSoldImpact}
    >
      <article
        onPointerEnter={preview.start}
        onPointerLeave={preview.stop}
        onPointerCancel={preview.stop}
        className={`bg-[var(--card-bg)] rounded-xl border border-[var(--border)] overflow-hidden w-full min-w-0 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:border-accent/25 ${showSoldImpact ? 'sold-impact-card-vanish' : ''}`}
      >
        <div className="relative w-full aspect-[3/4] bg-[var(--border)] overflow-hidden" data-product-card-media>
          {/* Keep the complete product in view, regardless of the source image aspect ratio.
              The still and optional rotating model share a responsive safe area. */}
          <div className="absolute inset-[5%]" data-product-card-safe-area>
            <SafeProductImage
              src={imageSrc}
              alt={cardAlt}
              fit="contain"
              fill
              sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw"
              priority={priority}
              optimize
            />
            {preview.active && <ProductInteractiveMedia product={product} productName={displayName} mode="card" posterUrl={rawPoster} selectedColorHex={previewColor?.hex} className="absolute inset-0 z-[1] w-full h-full" />}
          </div>
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
            <button
              type="button"
              onClick={onWishlistLikeClick}
              disabled={isToggling}
              aria-busy={isToggling}
              className={`relative flex items-center gap-1 px-2 py-1.5 rounded-full bg-white/90 dark:bg-gray-800/90 hover:bg-white dark:hover:bg-gray-800 transition-shadow duration-200 disabled:opacity-80 ${likePulse ? 'product-like-pulse' : ''} ${showLikes ? likesGlow : ''}`}
              aria-label={isFavorite ? (t('wishlist.remove')) : (t('wishlist.add'))}
              title={
                pointLimitReached && userId && !isFavorite
                  ? t('gamification.likeLimitReached')
                  : showLikes
                    ? (t('product.likesCount', { count: likesCount }))
                    : undefined
              }
            >
              <HeartIcon filled={isFavorite} className={`w-5 h-5 shrink-0 ${isFavorite ? 'text-red-500' : 'text-muted'}`} />
              {pointLimitReached && userId && !isFavorite && (
                <Lock className="w-3 h-3 absolute -top-0.5 -right-0.5 text-muted bg-white dark:bg-gray-800 rounded-full p-0.5" aria-hidden />
              )}
              {showLikes && (
                <span className="text-sm font-semibold tabular-nums text-foreground min-w-[1.25rem] text-center">{likesCount}</span>
              )}
            </button>
          </div>
          {product.type === 'sourcing_deal' && <SourcingDealBadge product={product} t={t} serverNow={serverNow} />}
          {showFomoBadge && (
            <span className="absolute bottom-3 left-3 px-2 py-1 text-xs font-medium bg-orange-500/90 text-white rounded shadow-sm">
              🔥 {t('product.popular')}
            </span>
          )}
          {saleActive && product.type !== 'sourcing_deal' && (
            <span className="absolute top-3 left-3 px-2 py-1 text-xs font-bold bg-discount text-white rounded">
              {salePercent != null ? `-${salePercent}%` : t('status.deal')}
            </span>
          )}
          {product.isNew && !saleActive && product.type !== 'sourcing_deal' && (
            <span className="absolute top-3 left-3 px-2 py-1 text-xs font-medium bg-accent text-white rounded">
              {t('status.new')}
            </span>
          )}
          {wishlistAvailability === 'unavailable' && (
            <span className="absolute bottom-3 right-3 px-2 py-1 text-xs font-semibold rounded bg-neutral-800/85 text-white">
              {t('wishlist.temporarilyUnavailable')}
            </span>
          )}
          {showSoldImpact && <SoldImpactOverlay label={t('status.expired')} />}
          {saleActive && product.type !== 'sourcing_deal' && (
            <SaleCountdown product={product} variant="overlay" />
          )}
        </div>
        {product.type === 'sourcing_deal' && (
          <SourcingDealCardCountdown
            product={product}
            serverNow={serverNow}
            forceArchivingSoon={expiredListMode}
            onExpired={onExpired}
          />
        )}
        <div className="p-4">
          <h3 className="font-heading font-semibold text-foreground group-hover:text-accent transition-colors line-clamp-2">
            {displayName}
          </h3>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            {hasDiscount && (
              <span className="text-sm text-muted line-through">
                <StorefrontPrice huf={product.priceHuf} className="text-sm text-muted" hintClassName="hidden" showEuroHintOnHu={false} />
              </span>
            )}
            <StorefrontPrice
              huf={priceHuf}
              className={hasDiscount ? 'text-discount font-semibold' : 'text-foreground font-semibold'}
            />
          </div>
          <p className="mt-1 text-sm text-muted">{t(`condition.${product.condition}`)}</p>
          {product.type === 'sourcing_deal' && !sourcingListMode ? (
            <p className="mt-0.5 text-xs text-muted">{t('product.sourcingCardLabel')}</p>
          ) : product.type !== 'sourcing_deal' ? (
            <p className="mt-0.5 text-xs text-muted">{t('product.stockLabel')}</p>
          ) : null}
        </div>
      </article>
    </Link>
  )
}

function HeartIcon({ filled, className }: { filled: boolean; className?: string }) {
  return filled ? (
    <svg className={`${className} text-red-500`} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  ) : (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  )
}
