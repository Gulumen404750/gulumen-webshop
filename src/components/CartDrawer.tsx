'use client'

import Link from 'next/link'
import { useEffect, useRef, useMemo, useState } from 'react'
import { SafeProductImage } from '@/components/SafeProductImage'
import { usePathname, useRouter } from 'next/navigation'
import { getProductById as getProductByIdFromData } from '@/lib/data'
import { useCart } from '@/context/CartContext'
import { useProducts } from '@/context/ProductsContext'
import { useLocale } from '@/context/LocaleContext'
import { useDisplayMoney } from '@/hooks/useDisplayMoney'
import { useAuth } from '@/context/AuthContext'
import { useCatCoupon } from '@/context/CatCouponContext'
import { useLuckySpin } from '@/hooks/useLuckySpin'
import { useAuctionBlockedShopProducts } from '@/hooks/useAuctionBlockedShopProducts'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { CheckoutSourcingModal } from '@/components/CheckoutSourcingModal'
import {
  computeCheckoutTotals,
  applyLuckySpinLockedPrices,
} from '@/lib/checkout'
import { resolveCartLine, resolveCartLinePriceHuf } from '@/lib/cart-line'
import { buildCartCouponPreviewInputs, cartCouponDiscountPercent } from '@/lib/cart-coupon-preview'
import { useStoredTypedCoupon } from '@/hooks/useStoredTypedCoupon'
import { isAbandonedCartSource } from '@/lib/abandoned-cart-offer'
import { formatAbandonedCartValidityEmailDate } from '@/lib/abandoned-cart-validity'

type Props = { isOpen: boolean; onClose: () => void }

export function CartDrawer({ isOpen, onClose }: Props) {
  const { t, locale } = useLocale()
  const { money } = useDisplayMoney()
  const router = useRouter()
  const pathname = usePathname()
  const onCartPage = pathname === '/kosar'
  const { items, removeItem } = useCart()
  const { isDiscountActive, discountPercent: promoPercent } = useCatCoupon()
  const typedCoupon = useStoredTypedCoupon(items)
  const { getProductById: getProductByIdFromContext } = useProducts()
  const getProductById = (id: string) => getProductByIdFromContext(id) ?? getProductByIdFromData(id)
  const { userId } = useAuth()
  const { data: luckySpinData } = useLuckySpin(!!userId)
  const drawerRef = useRef<HTMLDivElement>(null)
  const [showCheckoutModal, setShowCheckoutModal] = useState(false)

  useFocusTrap(drawerRef, isOpen && !showCheckoutModal)

  const luckySpinRecord = useMemo(() => {
    if (!luckySpinData?.spin || !luckySpinData.isActive) return null
    return {
      id: luckySpinData.spin.id,
      userId: userId ?? '',
      weekId: luckySpinData.spin.weekId,
      productIds: luckySpinData.spin.productIds,
      priceSnapshot: Object.fromEntries(
        (luckySpinData.spin.products ?? []).map((p) => [
          p.id,
          p.discountPriceHuf ?? p.priceHuf,
        ])
      ),
      generatedAt: new Date(luckySpinData.spin.generatedAt),
      expiresAt: new Date(luckySpinData.spin.expiresAt),
    }
  }, [luckySpinData, userId])

  const cartProductIdsForBlock = useMemo(
    () => [...new Set([...items.map((i) => i.productId), ...(luckySpinRecord?.productIds ?? [])])],
    [items, luckySpinRecord]
  )
  const { blocked: luckySpinBlockedProductIds } = useAuctionBlockedShopProducts(
    cartProductIdsForBlock,
    Boolean(userId)
  )

  const spinProductIds = useMemo(
    () =>
      new Set(
        (luckySpinRecord?.productIds ?? []).filter((id) => !luckySpinBlockedProductIds.has(id))
      ),
    [luckySpinRecord, luckySpinBlockedProductIds]
  )

  const cartCouponInputs = useMemo(
    () =>
      buildCartCouponPreviewInputs({
        promoActive: isDiscountActive,
        promoPercent: promoPercent,
        typedCoupon,
      }),
    [isDiscountActive, promoPercent, typedCoupon]
  )

  const cartCouponPercentFraction = cartCouponDiscountPercent(cartCouponInputs)

  const checkoutPreview = useMemo(() => {
    const cartLines = items.map((item) => {
      const p = getProductById(item.productId)
      const line = resolveCartLine(item, p, locale)
      return {
        productId: item.productId,
        qty: item.qty,
        priceHuf: line.priceHuf,
        fulfillmentType: (p?.type === 'sourcing_deal' ? 'procurement' : 'stock') as 'stock' | 'procurement',
        name: line.name,
      }
    })
    const lockedLines = applyLuckySpinLockedPrices(cartLines, luckySpinRecord)
    return computeCheckoutTotals({
      lines: lockedLines,
      coupon: cartCouponInputs.coupon,
      abandonedCart: cartCouponInputs.abandonedCart,
      luckySpin: luckySpinRecord,
      luckySpinBlockedProductIds,
    })
  }, [items, getProductById, luckySpinRecord, locale, cartCouponInputs, luckySpinBlockedProductIds])

  const {
    subtotalHuf,
    luckySpinDiscountHuf,
    couponDiscountHuf,
    merchandiseTotalHuf,
  } = checkoutPreview
  const luckySpinDiscountActive = checkoutPreview.luckySpin.active
  const luckySpinDiscountPercent = checkoutPreview.luckySpin.discountPercent

  const abandonedOfferValidityLabel = useMemo(() => {
    if (!typedCoupon?.validUntil || !isAbandonedCartSource(typedCoupon.source)) return null
    return formatAbandonedCartValidityEmailDate(typedCoupon.validUntil)
  }, [typedCoupon])

  const sortedItems = useMemo(() => {
    const promo: typeof items = []
    const normal: typeof items = []
    for (const item of items) {
      if (spinProductIds.has(item.productId)) promo.push(item)
      else normal.push(item)
    }
    return [...promo, ...normal]
  }, [items, spinProductIds])

  const hasSourcingItems = useMemo(() => {
    return items.some((item) => getProductById(item.productId)?.type === 'sourcing_deal')
  }, [items])

  useEffect(() => {
    if (onCartPage && isOpen) onClose()
  }, [onCartPage, isOpen, onClose])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen || onCartPage) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isOpen, onCartPage])

  if (!isOpen || onCartPage) return null

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 top-[var(--site-header-height)] z-[90] bg-black/50"
        aria-hidden
        onClick={onClose}
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('cart.title')}
        className="fixed top-[var(--site-header-height)] right-0 bottom-0 z-[95] w-full max-w-md bg-[var(--card-bg)] border-l border-[var(--border)] shadow-xl flex flex-col"
      >
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <h2 className="font-heading text-lg font-bold text-foreground">{t('cart.title')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-[var(--border)]"
            aria-label={t('buttons.close')}
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <p className="text-muted py-8">{t('cart.empty')}</p>
          ) : (
            <ul className="space-y-3">
              {sortedItems.map((item) => {
                const product = getProductById(item.productId)
                const line = resolveCartLine(item, product, locale)
                const catalogUnitHuf = resolveCartLinePriceHuf(item, product)
                const isPromo = spinProductIds.has(item.productId)
                const lockedUnitHuf = luckySpinRecord?.priceSnapshot?.[item.productId]
                const unitPriceHuf = lockedUnitHuf != null && lockedUnitHuf > 0 ? lockedUnitHuf : catalogUnitHuf
                const showPromoPrice = isPromo && luckySpinDiscountActive
                const discountedUnitHuf = showPromoPrice && luckySpinDiscountPercent > 0
                  ? Math.round(unitPriceHuf * (1 - luckySpinDiscountPercent))
                  : unitPriceHuf
                const lineKey = `${item.productId}-${item.options?.colorHex ?? item.options?.colorName ?? ''}-${item.options?.materialName ?? ''}`
                return (
                  <li key={lineKey} className="cart-drawer-item p-3 rounded-lg border border-[var(--border)]">
                    <div className="w-14 h-14 shrink-0 rounded-lg bg-[var(--border)] relative overflow-hidden">
                      <SafeProductImage
                        src={line.image}
                        alt={line.name}
                        fit="cover"
                        fill
                        sizes="56px"
                      />
                    </div>
                    <div className="cart-drawer-item__body">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-foreground text-sm line-clamp-2 min-w-0">{line.name}</p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.options)}
                          className="shrink-0 whitespace-nowrap text-xs text-muted hover:text-red-600"
                        >
                          {t('cart.remove')}
                        </button>
                      </div>
                      {isPromo && (
                        <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-accent mt-0.5">
                          {t('luckySpin.weeklyOffer')}
                        </span>
                      )}
                      {item.options?.colorName && (
                        <p className="text-foreground text-xs">
                          <span className="cart-item-card__option">{t('product.color')}: {item.options.colorName}</span>
                        </p>
                      )}
                      <p className="cart-item-card__meta text-muted text-xs mt-0.5">
                        {showPromoPrice ? (
                          <>
                            <span className="line-through">{money(unitPriceHuf)}</span>
                            <span className="text-discount font-medium">{money(discountedUnitHuf)}</span>
                          </>
                        ) : (
                          <span>{money(discountedUnitHuf)}</span>
                        )}
                        <span>× {item.qty}</span>
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="p-4 border-t border-[var(--border)] space-y-2">
            <div className="flex justify-between text-sm text-foreground">
              <span>{t('cart.subtotal')}</span>
              <span>{money(subtotalHuf)}</span>
            </div>
            {couponDiscountHuf > 0 && (
              <>
                <div className="flex justify-between text-sm text-discount">
                  <span>
                    {cartCouponPercentFraction > 0
                      ? t('payment.couponDiscountWithCode', {
                          percent: Math.round(cartCouponPercentFraction * 100),
                        })
                      : t('payment.couponDiscountLine')}
                  </span>
                  <span>−{money(couponDiscountHuf)}</span>
                </div>
                {abandonedOfferValidityLabel && (
                  <p className="text-xs text-muted">
                    {t('gamification.couponValidUntil', { date: abandonedOfferValidityLabel })}
                  </p>
                )}
              </>
            )}
            {luckySpinDiscountHuf > 0 && (
              <div className="flex justify-between text-sm text-discount">
                <span>{t('luckySpin.cartDiscount')}</span>
                <span>−{money(luckySpinDiscountHuf)}</span>
              </div>
            )}
            <div className="flex justify-between font-heading font-semibold text-foreground pt-1">
              <span>{t('cart.total')}</span>
              <span>{money(merchandiseTotalHuf)}</span>
            </div>
            <Link
              href="/kosar"
              className="block w-full py-3 text-center border-2 border-[var(--border)] text-foreground font-heading font-semibold rounded-lg hover:bg-[var(--border)] transition-colors"
              onClick={onClose}
            >
              {t('cart.title')}
            </Link>
            <button
              type="button"
              onClick={() => {
                onClose()
                if (hasSourcingItems) {
                  setShowCheckoutModal(true)
                } else {
                  router.push('/fizetes')
                }
              }}
              className="block w-full py-3 text-center bg-accent text-white font-heading font-semibold rounded-lg hover:opacity-90 transition-opacity"
            >
              {t('buttons.checkout')}
            </button>
          </div>
        )}
      </div>
      <CheckoutSourcingModal
        isOpen={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        onConfirm={() => {
          setShowCheckoutModal(false)
          router.push('/fizetes')
        }}
      />
    </>
  )
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}
