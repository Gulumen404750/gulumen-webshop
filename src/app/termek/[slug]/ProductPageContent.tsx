'use client'

import { notFound } from 'next/navigation'
import Link from 'next/link'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import { Box, Camera, ChevronLeft, ChevronRight, Share2 } from 'lucide-react'
import { getDisplayStock, getProductName, getSourcingDealStatus, isUnlimitedStock } from '@/lib/data'
import { isValidImageUrl, normalizeImageUrl } from '@/lib/product-images'
import {
  cleanCdnUrls,
  cdnThumbnailUrl,
} from '@/lib/cdn'
import { SafeProductImage } from '@/components/SafeProductImage'
import { ProductPageMainGalleryImage } from '@/components/ProductPageMainGalleryImage'
import { ProductTabs } from '@/components/ProductTabs'
import { SourcingDealBox } from '@/components/SourcingDealBox'
import { Breadcrumbs, productBreadcrumbs } from '@/components/Breadcrumbs'
import { ProductJsonLd } from '@/components/ProductJsonLd'
import { ProductCard } from '@/components/ProductCard'
import { ProductStaggerItem } from '@/components/ProductStaggerItem'
import { Lightbox } from '@/components/Lightbox'
import { ProductInteractiveMedia } from '@/components/ProductInteractiveMedia'
import { productHasInteractiveSpin } from '@/lib/product-interactive-media'
import { approvedProductModelUrl } from '@/lib/product-3d-preview'
import { gallerySwipeDirection, nextGallerySelection } from '@/lib/product-gallery-navigation'
import { SoldImpactOverlay } from '@/components/SoldImpactOverlay'

import {
  getAvailableColorVariants,
  shouldShowStorefrontColorPicker,
  getBaseColorVariant,
  getFilamentColorName,
  getGalleryImagesForColor,
  hasAnyColorImages,
  normalizeHexColor,
  type ColorVariant,
} from '@/lib/filamentColors'
import { defaultMaterialForProduct } from '@/lib/filamentMaterials'
import { buildColorableProductShareUrl } from '@/lib/product-share-url'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { useLocale } from '@/context/LocaleContext'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { useWishlist } from '@/context/WishlistContext'
import { useToast } from '@/context/ToastContext'
import { StorefrontPrice } from '@/components/StorefrontPrice'
import { trackAddToCart } from '@/lib/analytics'
import { SaleCountdown } from '@/components/SaleCountdown'
import { useSaleActive } from '@/hooks/useSaleActive'
import { useProductLikeToggle } from '@/hooks/useProductLikeToggle'
import type { Product } from '@/lib/data'
import { buildProductImageAlt } from '@/lib/product-image-alt'

const RECENTLY_VIEWED_KEY = 'gulumen-recently-viewed'
const RECENTLY_VIEWED_MAX = 6

function useRecentlyViewed(productId: string, productSlug: string) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY)
      const list: string[] = raw ? JSON.parse(raw) : []
      const next = [productId, ...list.filter((id) => id !== productId)].slice(0, RECENTLY_VIEWED_MAX)
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }, [productId, productSlug])
}

/** Szerver oldali viewsCount növelés – bot/admin a API-n kiszűrve. */
function useProductViewCount(productId: string) {
  useEffect(() => {
    if (!productId) return
    const key = `gulumen-viewed-${productId}`
    try {
      // Sessionenként egyszer (ugyanarra a termékre ne pörögjön feleslegesen)
      if (sessionStorage.getItem(key) === '1') return
      sessionStorage.setItem(key, '1')
    } catch {
      // sessionStorage nem elérhető – akkor is elküldjük
    }
    void fetch(`/api/products/${encodeURIComponent(productId)}/view`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
    }).catch(() => {})
  }, [productId])
}

const showLikesForProduct = (type: string | undefined) => type === 'stock' || type === 'sourcing_deal'

type Props = { product: Product; slug: string; serverNow?: number; similarProducts: Product[] }

export function ProductPageContent({ product, slug, serverNow, similarProducts }: Props) {
  const { t, locale } = useLocale()
  const searchParams = useSearchParams()
  const { items, addItem, itemCount } = useCart()
  const { userId } = useAuth()
  const { isInWishlist, isDismissed, applyOptimisticToggle } = useWishlist()
  const { toast } = useToast()
  const isFavorite = isInWishlist(product.id)
  const visibleSimilarProducts = useMemo(
    () => similarProducts.filter((p) => !isDismissed(p.id)),
    [similarProducts, isDismissed]
  )
  const [likesCount, setLikesCount] = useState(() => Math.max(0, product.likesCount ?? 0))
  const [pointLimitReached, setPointLimitReached] = useState(false)
  useRecentlyViewed(product.id, product.slug)
  useProductViewCount(product.id)
  const productName = getProductName(product, locale)
  const cartQty = items.find((x) => x.productId === product.id)?.qty ?? 0
  const effectiveOrdersCount = (product.ordersCount ?? 0) + cartQty
  const unlimitedStock = product.type !== 'sourcing_deal' && isUnlimitedStock(product)
  const stockFromSource = product.type === 'sourcing_deal' ? getDisplayStock(product, effectiveOrdersCount) : getDisplayStock(product)
  const maxAddable = product.type === 'sourcing_deal'
    ? stockFromSource
    : unlimitedStock
      ? Math.max(0, stockFromSource - cartQty)
      : Math.max(0, stockFromSource - cartQty)
  const [addQty, setAddQty] = useState(1)
  const [mainImageIndex, setMainImageIndex] = useState(0)
  const [galleryMode, setGalleryMode] = useState<'model' | 'photo'>('photo')
  const [modelFailed, setModelFailed] = useState(false)
  const [arSupported, setArSupported] = useState(false)
  const arActionRef = useRef<(() => void) | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const suppressPhotoClickUntil = useRef(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [spinPaused, setSpinPaused] = useState(false)
  const isColorable = !!product.isColorable
  const availableColors = getAvailableColorVariants(product.colorImages, isColorable)
  const usesColorGalleries = hasAnyColorImages(product.colorImages)
  /** Alapértelmezés: az Alaptermék (isBase) – a Kosárba gomb azonnal aktív. */
  const [selectedColor, setSelectedColor] = useState<ColorVariant | null>(() => {
    const hex = normalizeHexColor(searchParams.get('color') ?? '', '')
    return (hex ? availableColors.find((c) => c.hex.toLowerCase() === hex) : null) ?? getBaseColorVariant(availableColors) ?? availableColors[0] ?? null
  })
  const sourcingStatus =
    product.type === 'sourcing_deal'
      ? getSourcingDealStatus(product, new Date(serverNow ?? Date.now()), effectiveOrdersCount)
      : null
  const [showSoldOverlay, setShowSoldOverlay] = useState<boolean>(
    () => sourcingStatus === 'closed' || sourcingStatus === 'soldout'
  )
  const safeAddQty = maxAddable > 0 ? Math.min(Math.max(1, addQty), maxAddable) : 1

  /** Separate still-photo index and 3D selection; the first real photo is no longer hidden by 3D. */
  const showColorPicker = shouldShowStorefrontColorPicker(product.colorImages, isColorable)
  const effectiveColor = selectedColor ?? (!showColorPicker ? getBaseColorVariant(availableColors) ?? availableColors[0] ?? null : null)
  const images = useMemo(
    () => cleanCdnUrls(getGalleryImagesForColor(product, effectiveColor?.id).map(normalizeImageUrl).filter(isValidImageUrl)),
    [product, effectiveColor?.id]
  )
  const photoIndex = Math.max(0, Math.min(mainImageIndex, images.length - 1))
  const hasMultipleImages = images.length > 1
  // Keep the existing stock/business calculations unchanged; the viewer only trusts explicit GLB URLs.
  const hasInteractiveSpin = productHasInteractiveSpin(product)
  const hasApprovedModel = Boolean(approvedProductModelUrl(product.modelUrl))
  const hasUsableModel = hasApprovedModel && !modelFailed && !showSoldOverlay
  const showSpinHero = hasUsableModel && (galleryMode === 'model' || images.length === 0)
  const hasNavigation = images.length + (hasUsableModel ? 1 : 0) > 1

  const selectPhoto = useCallback((index: number) => {
    setGalleryMode('photo')
    setMainImageIndex(index)
  }, [])
  const changeGallery = useCallback((direction: -1 | 1) => {
    const selection = nextGallerySelection(showSpinHero ? 'model' : photoIndex, direction, images.length, hasUsableModel)
    if (selection === 'model') setGalleryMode('model')
    else if (selection != null) selectPhoto(selection)
  }, [showSpinHero, photoIndex, images.length, hasUsableModel, selectPhoto])
  const onModelError = useCallback(() => { setModelFailed(true); setGalleryMode('photo') }, [])
  const onArActionChange = useCallback((action: (() => void) | null) => {
    arActionRef.current = action; setArSupported(Boolean(action))
  }, [])
  const openAr = useCallback(() => {
    // Stay in the user's tap gesture and keep the already loaded model/material.
    if (!arActionRef.current) return
    flushSync(() => setGalleryMode('model'))
    arActionRef.current?.()
  }, [])
  const onPhotoTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) { touchStart.current = null; suppressPhotoClickUntil.current = Date.now() + 450; return }
    touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
  }
  const onPhotoTouchMove = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) { touchStart.current = null; suppressPhotoClickUntil.current = Date.now() + 450 }
  }
  const onPhotoTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current; touchStart.current = null
    if (!start || event.touches.length !== 0 || !event.changedTouches.length) return
    const dx = event.changedTouches[0].clientX - start.x
    const dy = event.changedTouches[0].clientY - start.y
    const direction = gallerySwipeDirection(dx, dy)
    if (Math.abs(dx) > 15 || Math.abs(dy) > 15) suppressPhotoClickUntil.current = Date.now() + 450
    if (direction) changeGallery(direction)
  }
  const onPhotoTouchCancel = () => { touchStart.current = null; suppressPhotoClickUntil.current = Date.now() + 450 }

  useEffect(() => {
    setMainImageIndex((index) => Math.max(0, Math.min(index, images.length - 1)))
  }, [images.length])
  useEffect(() => {
    setModelFailed(false); setGalleryMode('photo'); setMainImageIndex(0); setSpinPaused(false)
  }, [product.id, product.modelUrl])

  const saleActive = useSaleActive(product)
  const priceHuf = saleActive && product.discountPriceHuf ? product.discountPriceHuf : product.priceHuf
  const hasDiscount = saleActive && !!product.discountPriceHuf

  const canAddToCart = !showColorPicker || selectedColor !== null
  const canShareConfiguration = showColorPicker && selectedColor !== null
  const adminMaterial = defaultMaterialForProduct(product.materials)
  const selectedColorName = effectiveColor ? getFilamentColorName(effectiveColor, locale) : undefined
  const galleryMainAlt = buildProductImageAlt(productName, {
    context: 'gallery-main',
    index: photoIndex + 1,
    colorName: selectedColorName,
  })

  const availableColorIds = availableColors.map((c) => c.id).join(',')

  useEffect(() => {
    if (!showColorPicker) {
      setSelectedColor(null)
      return
    }
    const colors = getAvailableColorVariants(product.colorImages, isColorable)
    if (colors.length === 0) {
      setSelectedColor(null)
      return
    }

    const colorParam = searchParams.get('color')
    if (colorParam) {
      const normalized = normalizeHexColor(colorParam, '')
      if (normalized) {
        const fromUrl = colors.find((c) => c.hex.toLowerCase() === normalized)
        if (fromUrl) {
          setSelectedColor(fromUrl)
          return
        }
      }
    }

    // URL-ben nincs érvényes szín → tartsuk meg a jelenlegi érvényes választást, különben az Alaptermék
    setSelectedColor((prev) => {
      if (prev && colors.some((c) => c.id === prev.id)) return prev
      return getBaseColorVariant(colors) ?? colors[0] ?? null
    })
  }, [searchParams, showColorPicker, availableColorIds, product.colorImages, isColorable])

  const handleSelectColor = (color: ColorVariant) => {
    setSelectedColor(color)
  }

  const handleShareConfiguration = useCallback(async () => {
    if (!canShareConfiguration || !selectedColor) return
    const url = buildColorableProductShareUrl(window.location.origin, slug, {
      colorHex: selectedColor.hex,
    })
    const copied = await copyTextToClipboard(url)
    toast(copied ? t('product.shareCopied') : t('product.shareCopyFailed'))
  }, [canShareConfiguration, selectedColor, slug, t, toast])

  const handleAddToCart = () => {
    if (!canAddToCart) return
    const color = effectiveColor
    const options =
      color || adminMaterial
        ? {
            ...(color
              ? {
                  colorName: getFilamentColorName(color, locale),
                  colorHex: color.hex,
                }
              : {}),
            ...(adminMaterial ? { materialName: adminMaterial } : {}),
          }
        : undefined
    addItem(product.id, safeAddQty, options, product)
    trackAddToCart(product.id, priceHuf * safeAddQty)
    toast(t('cart.toastAdded'), {
      action: { label: t('buttons.openCart'), href: '/kosar' },
    })
  }

  const showLikes = showLikesForProduct(product.type)

  const onUnauthorizedLike = useCallback(() => {
    toast(t('wishlist.loginRequired'))
  }, [toast, t])

  const { toggle: toggleLike, isToggling: isLikeToggling, shouldIgnoreExternalCount, canAcceptExternalLike } =
    useProductLikeToggle({
      product,
      userId,
      isFavorite,
      likesCount,
      setLikesCount,
      onUnauthorized: onUnauthorizedLike,
      onPointLimit: setPointLimitReached,
    })

  useEffect(() => {
    if (!showLikes) return
    let cancelled = false
    fetch(`/api/products/${product.id}/like`, { credentials: 'include', cache: 'no-store' })
      .then((r) => r.ok && r.json())
      .then((data) => {
        if (cancelled || !data) return
        if (
          !shouldIgnoreExternalCount() &&
          typeof data.likesCount === 'number' &&
          Number.isFinite(data.likesCount)
        ) {
          setLikesCount(Math.max(0, Math.floor(data.likesCount)))
        }
        if (canAcceptExternalLike(data?.liked === true)) {
          applyOptimisticToggle(product, true)
        }
        if (typeof data?.pointLimitReached === 'boolean') setPointLimitReached(data.pointLimitReached)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id, showLikes, userId])

  const displayLikes = likesCount

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <ProductJsonLd product={product} />
      <Breadcrumbs
        items={productBreadcrumbs(product.category, productName, {
          productsLabel: t('nav.products'),
          locale,
        })}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          <div className="space-y-2">
            <div
              data-product-gallery-main
              className="w-full aspect-[3/4] rounded-xl border border-[var(--border)] bg-[var(--card-bg)] relative overflow-hidden"
            >
              <ProductPageMainGalleryImage images={images} activeIndex={photoIndex} alt={galleryMainAlt} priority />
              {!showSpinHero && <button
                type="button"
                data-testid="product-photo-swipe"
                className="absolute inset-0 z-[2] w-full h-full cursor-zoom-in"
                style={{ touchAction: 'pan-y pinch-zoom' }}
                onClick={() => { if (Date.now() >= suppressPhotoClickUntil.current && images.length > 0) setLightboxOpen(true) }}
                onTouchStart={onPhotoTouchStart} onTouchMove={onPhotoTouchMove} onTouchEnd={onPhotoTouchEnd} onTouchCancel={onPhotoTouchCancel}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); changeGallery(event.key === 'ArrowLeft' ? -1 : 1) }
                }}
                aria-label={t('product.openGallery')}
              />}
              {hasUsableModel && <ProductInteractiveMedia
                product={product} productName={productName}
                mode="page" active={showSpinHero}
                paused={spinPaused} onPauseToggle={() => setSpinPaused((p) => !p)}
                selectedColorHex={effectiveColor?.hex} posterUrl={images[0]}
                onModelError={onModelError} onArActionChange={onArActionChange}
                className="absolute inset-0 z-[3] w-full h-full"
              />}
              {hasNavigation && ([-1, 1] as const).map((direction) => (
                <button key={direction} type="button" onClick={() => changeGallery(direction)}
                  data-testid={direction < 0 ? 'product-gallery-prev' : 'product-gallery-next'}
                  className={`hidden sm:flex absolute ${direction < 0 ? 'left-2' : 'right-2'} top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/55 text-white p-2 hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white`}
                  aria-label={t(direction < 0 ? 'product.prevImage' : 'product.nextImage')}
                >{direction < 0 ? <ChevronLeft size={22} /> : <ChevronRight size={22} />}</button>
              ))}
              {showSoldOverlay && <SoldImpactOverlay className="rounded-xl" label={t('status.expired')} />}
            </div>
            {hasNavigation && (
              <div className="flex sm:hidden flex-wrap items-center justify-center" data-testid="product-gallery-mobile-pager">
                {images.map((_, i) => (
                  <button key={i} type="button" aria-label={`${productName} ${i + 1}`} aria-pressed={!showSpinHero && photoIndex === i}
                    data-testid={`product-gallery-mobile-photo-${i}`} onClick={() => selectPhoto(i)}
                    className="w-9 h-9 flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                    <span aria-hidden className={`w-2.5 h-2.5 rounded-full ${!showSpinHero && photoIndex === i ? 'bg-accent' : 'border border-muted bg-transparent'}`} />
                  </button>
                ))}
                {hasUsableModel && (
                  <button type="button" aria-label={t('product.view3D')} aria-pressed={showSpinHero}
                    data-testid="product-gallery-mobile-model" onClick={() => setGalleryMode('model')}
                    className="w-9 h-9 flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                    <span aria-hidden className={`w-2.5 h-2.5 rounded-full ${showSpinHero ? 'bg-accent' : 'border border-muted bg-transparent'}`} />
                  </button>
                )}
              </div>
            )}
            {showSpinHero && <p className="text-center text-sm text-muted">{t('product.view360Hint')}</p>}
            {modelFailed && <p role="status" className="text-center text-sm text-muted">{t('product.modelLoadError')} {t('product.modelPhotoFallback')}</p>}
            {showColorPicker && (
              <div className="rounded-xl border border-accent/40 bg-accent/5 p-3 lg:hidden">
                <p className="text-sm font-medium text-foreground mb-2">
                  {t('product.color')} *
                </p>
                <div
                  role="radiogroup"
                  aria-label={t('product.color')}
                  className="flex flex-wrap gap-2"
                >
                  {availableColors.map((color) => {
                    const colorName = getFilamentColorName(color, locale)
                    const isSelected = selectedColor?.id === color.id
                    return (
                      <button
                        key={`mobile-img-${color.id}`}
                        type="button"
                        role="radio"
                        onClick={() => handleSelectColor(color)}
                        className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-sm transition-colors ${
                          isSelected
                            ? 'border-accent bg-accent/10 text-foreground'
                            : 'border-[var(--border)] bg-[var(--card-bg)] text-foreground hover:border-accent/50'
                        }`}
                        aria-checked={isSelected}
                        aria-label={colorName}
                        title={colorName}
                      >
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-[var(--border)] shadow-inner"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden
                        />
                        <span>{colorName}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {usesColorGalleries ? t('product.selectColorHintWithPhotos') : t('product.selectColorHint')}
                </p>
              </div>
            )}
          </div>
          {(hasMultipleImages || hasApprovedModel) && (
            <div className="flex gap-2 overflow-x-auto items-center" data-testid="product-gallery-thumbnails">
              {images.slice(0, 12).map((img, i) => (
                <button
                  key={`${img}-${i}`} type="button" onClick={() => selectPhoto(i)} data-testid={`product-gallery-photo-${i}`}
                  className={`w-20 h-20 shrink-0 rounded-lg border-2 bg-[var(--card-bg)] relative overflow-hidden transition-colors ${
                    !showSpinHero && photoIndex === i ? 'border-accent ring-2 ring-accent/30' : 'border-[var(--border)] hover:border-accent/50'
                  }`}
                  aria-label={`${productName} ${i + 1}`} aria-pressed={!showSpinHero && photoIndex === i}
                >
                  <SafeProductImage src={cdnThumbnailUrl(img)} alt={buildProductImageAlt(productName, { context: 'gallery-thumb', index: i + 1, colorName: selectedColorName })} fit="cover" fill sizes="80px" priority={i === 0} preferNative />
                </button>
              ))}
              {hasApprovedModel && !showSoldOverlay && (
                <button type="button" onClick={() => { setModelFailed(false); setGalleryMode('model') }}
                  className={`w-20 h-20 shrink-0 rounded-lg border-2 bg-[var(--card-bg)] flex flex-col items-center justify-center gap-1 text-xs font-medium ${showSpinHero ? 'border-accent ring-2 ring-accent/30' : 'border-[var(--border)] hover:border-accent/50'}`}
                  aria-label={t('product.view3D')} aria-pressed={showSpinHero} data-testid="product-gallery-3d"
                ><Box size={22} /><span>3D / 360°</span></button>
              )}
            </div>
          )}
          {arSupported && hasUsableModel && (
            <button type="button" onClick={openAr} aria-label={t('product.viewInRoom')} data-testid="product-gallery-ar"
              className="w-24 h-20 shrink-0 rounded-lg border-2 border-[var(--border)] bg-[var(--card-bg)] hover:border-accent/50 flex flex-col items-center justify-center gap-1 p-1 text-xs font-medium text-center"
            ><Camera size={22} /><span>{t('product.viewInRoom')}</span></button>
          )}
          {lightboxOpen && (
            <Lightbox
              images={images}
              productName={productName}
              currentIndex={photoIndex}
              onClose={() => setLightboxOpen(false)}
              onIndexChange={selectPhoto}
            />
          )}
        </div>

        <div>
          <h1 className="font-heading text-2xl lg:text-3xl font-bold text-foreground">{productName}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {showLikes && (
              <p className="text-sm text-muted flex items-center gap-1.5" aria-label={t('product.likesCount', { count: displayLikes })}>
                <span className="text-red-500" aria-hidden>❤️</span>
                <span className="tabular-nums font-medium text-foreground">{t('product.likesCount', { count: displayLikes })}</span>
              </p>
            )}
            <button
              type="button"
              onClick={() => toggleLike()}
              disabled={isLikeToggling}
              aria-busy={isLikeToggling}
              className="text-sm font-medium text-accent hover:underline disabled:opacity-70"
              aria-label={isFavorite ? (t('wishlist.remove')) : (t('wishlist.add'))}
            >
              {isFavorite ? (t('wishlist.remove')) : (t('wishlist.add'))}
            </button>
            {pointLimitReached && userId && !isFavorite && (
              <p className="text-xs text-muted w-full">{t('gamification.likeLimitReached')}</p>
            )}
          </div>
          <div className="mt-4 flex items-baseline gap-3 flex-wrap">
            {hasDiscount && (
              <span className="text-lg text-muted line-through">
                <StorefrontPrice huf={product.priceHuf} className="text-lg text-muted" showEuroHintOnHu={false} />
              </span>
            )}
            <StorefrontPrice
              huf={priceHuf}
              className={`text-2xl ${hasDiscount ? 'text-discount font-bold' : 'text-foreground font-bold'}`}
              hintClassName="text-muted text-base font-normal"
            />
            {saleActive && product.type !== 'sourcing_deal' && (
              <SaleCountdown product={product} variant="inline" />
            )}
          </div>
          <p className="mt-2 text-muted">{t(`condition.${product.condition}`)}</p>
          {product.variants && product.variants.length > 0 && (
            <div className="mt-4">
              <span className="text-sm font-medium text-foreground">{t('product.sizeVariant')}: </span>
              <span className="text-muted">
                {product.variants.map((v) => v.size || v.color).filter(Boolean).join(', ')}
              </span>
            </div>
          )}
          {product.type === 'sourcing_deal' ? (
            <div className="mt-6">
              <SourcingDealBox product={product} serverNow={serverNow} onExpired={() => setShowSoldOverlay(true)} />
            </div>
          ) : (
            <>
              {showColorPicker && (
                <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
                  <p id="product-color-label" className="text-sm font-medium text-foreground mb-2">
                    {t('product.color')} *
                  </p>
                  <div
                    role="radiogroup"
                    aria-labelledby="product-color-label"
                    className="flex flex-wrap gap-2"
                  >
                    {availableColors.map((color) => {
                      const colorName = getFilamentColorName(color, locale)
                      const isSelected = selectedColor?.id === color.id
                      return (
                        <button
                          key={color.id}
                          type="button"
                          role="radio"
                          onClick={() => handleSelectColor(color)}
                          className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-sm transition-colors ${
                            isSelected
                              ? 'border-accent bg-accent/10 text-foreground'
                              : 'border-[var(--border)] bg-[var(--card-bg)] text-foreground hover:border-accent/50'
                          }`}
                          aria-checked={isSelected}
                          aria-label={colorName}
                          title={colorName}
                        >
                          <span
                            className="w-5 h-5 rounded-full shrink-0 border border-[var(--border)] shadow-inner"
                            style={{ backgroundColor: color.hex }}
                            aria-hidden
                          />
                          <span>{colorName}</span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {usesColorGalleries
                      ? t('product.selectColorHintWithPhotos')
                      : t('product.selectColorHint')}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleShareConfiguration()}
                    disabled={!canShareConfiguration}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-[var(--border)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!canShareConfiguration ? t('product.shareNeedSelection') : undefined}
                  >
                    <Share2 className="w-4 h-4 shrink-0" aria-hidden />
                    {t('product.share')}
                  </button>
                </div>
              )}
              <p className="mt-2 text-sm text-foreground">
                <strong>{t('product.inStock')}</strong>
                {unlimitedStock || hasInteractiveSpin
                  ? ` – ${t('product.inStockUnlimited')}`
                  : stockFromSource > 0
                    ? ` – ${t('product.inStockCount', { count: stockFromSource })}`
                    : ''}
              </p>
              {cartQty > 0 && (
                <p className="mt-1 text-sm text-muted">
                  {t('product.inCartCount', { count: cartQty })}
                </p>
              )}
              <p className="mt-1 text-sm text-muted">
                {t('product.shippingNote')} <strong className="text-foreground">{t('product.shipping24_48')}</strong>.
              </p>
              {stockFromSource > 0 ? (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {showColorPicker && !selectedColor && (
                    <p className="text-sm text-amber-600 dark:text-amber-400 font-medium w-full">
                      {t('product.selectColorToAdd')}
                    </p>
                  )}
                  {maxAddable > 0 && canAddToCart && (
                    <>
                      <label htmlFor="product-qty" className="text-sm font-medium text-foreground">
                        {t('product.quantity')}:
                      </label>
                      <select
                        id="product-qty"
                        value={safeAddQty}
                        onChange={(e) => setAddQty(Math.min(maxAddable, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                        className="rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2 text-foreground min-w-[4rem]"
                      >
                        {Array.from({ length: unlimitedStock || hasInteractiveSpin ? Math.min(maxAddable, 99) : maxAddable }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        className="inline-block px-8 py-3 bg-accent text-white font-heading font-semibold rounded-lg hover:opacity-90 transition-opacity"
                      >
                        {t('buttons.addToCart')}
                      </button>
                    </>
                  )}
                  {maxAddable > 0 && !canAddToCart && (
                    <button
                      type="button"
                      disabled
                      className="inline-block px-8 py-3 rounded-lg bg-[var(--border)] text-muted font-heading font-semibold cursor-not-allowed"
                    >
                      {t('buttons.addToCart')}
                    </button>
                  )}
                  {maxAddable === 0 && (
                    <p className="text-amber-600 dark:text-amber-400 font-medium text-sm">
                      {t('product.maxInCart')}
                    </p>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-6 px-8 py-3 rounded-lg bg-[var(--border)] text-muted font-heading font-semibold cursor-not-allowed"
                >
                  {t('status.soldOut')}
                </button>
              )}
            </>
          )}

          <div className="mt-10">
            <ProductTabs product={product} />
          </div>
        </div>
      </div>

      {visibleSimilarProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[var(--border)]">
          <h2 className="font-heading text-xl font-bold text-foreground mb-6">{t('product.similarProducts')}</h2>
          <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleSimilarProducts.map((p, i) => (
              <ProductStaggerItem key={p.id} index={i}>
                <ProductCard product={p} />
              </ProductStaggerItem>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
