'use client'

import { useState, useEffect, useLayoutEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { getProductName } from '@/lib/data'
import { SafeProductImage } from '@/components/SafeProductImage'
import { cdnCardUrl } from '@/lib/cdn'
import { useLocale } from '@/context/LocaleContext'
import { StorefrontPrice } from '@/components/StorefrontPrice'
import { useTheme } from '@/context/ThemeContext'
import { SaleCountdown } from '@/components/SaleCountdown'
import { useSaleActive } from '@/hooks/useSaleActive'
import { getSaleDiscountPercent } from '@/lib/storefront-config'
import type { Product } from '@/lib/data'
import { shopDealsListHref } from '@/lib/shop-deals-category'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import {
  isDealPopupClosedInSession,
  isDealPopupWithinCooldown,
  markDealPopupShown,
  readDealPopupShownAt,
} from '@/lib/deal-popup-frequency'

/** Webshop / aukció fejléc z-[300] – a popup és bezáró gomb mindig fölötte. */
export const DEAL_POPUP_Z = 400

type PopupConfig = {
  enabled: boolean
  title: string
  description: string
}

/**
 * Storefront akciós popup.
 * Admin beállítás: /admin/dashboard/deal-popup (enabled + termékek).
 * Feltétel: enabled && products.length > 0 && az első megjelenés óta nincs 24 óra.
 * Az időpont localStorage-ban van, minden oldalon ugyanaz. Bezárás nélkül is él.
 * Admin / fizetés / profil / kosár útvonalakon nem jelenik meg.
 */
export function DealPopup() {
  const pathname = usePathname()
  const { t } = useLocale()
  const { hasChosen, ready: themeReady } = useTheme()
  const [visible, setVisible] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [config, setConfig] = useState<PopupConfig | null>(null)
  const [products, setProducts] = useState<Product[]>([])

  const suppressOnPath =
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/fizetes') ||
    pathname?.startsWith('/profil') ||
    pathname === '/kosar'

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted || suppressOnPath) return
    if (isDealPopupClosedInSession(window.sessionStorage)) {
      setVisible(false)
      return
    }
    const shownAt = readDealPopupShownAt(window.localStorage)
    setVisible(!isDealPopupWithinCooldown(shownAt, Date.now()))
  }, [mounted, suppressOnPath, pathname])

  useEffect(() => {
    if (suppressOnPath) return
    let cancelled = false
    async function fetchPopup() {
      try {
        const res = await fetch('/api/deal-popup')
        const data = await res.json()
        if (cancelled) return
        setConfig(data.config ?? { enabled: false, title: '', description: '' })
        setProducts(Array.isArray(data.products) ? data.products : [])
      } catch {
        if (!cancelled) {
          setConfig({ enabled: false, title: '', description: '' })
          setProducts([])
        }
      }
    }
    fetchPopup()
    return () => {
      cancelled = true
    }
  }, [suppressOnPath])

  const close = () => {
    setVisible(false)
  }

  const show =
    themeReady &&
    hasChosen &&
    !suppressOnPath &&
    visible &&
    config?.enabled &&
    products.length > 0

  useBodyScrollLock(Boolean(show))

  useLayoutEffect(() => {
    if (!show) return
    markDealPopupShown(window.localStorage, Date.now())
  }, [show])

  if (!show) return null

  const title = config?.title?.trim() || t('dealPopup.titleFallback')

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      style={{ zIndex: DEAL_POPUP_Z }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="deal-popup-title"
    >
      <div className="absolute inset-0 bg-black/50" onClick={close} aria-hidden />
      <div className="relative flex w-full max-w-2xl max-h-[min(90dvh,100%)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl">
        <div className="relative z-20 shrink-0 grid grid-cols-[minmax(2.75rem,auto)_1fr_minmax(2.75rem,auto)] items-center gap-1 border-b border-[var(--border)] bg-[var(--card-bg)] px-2 py-2">
          <div className="min-w-[2.75rem]" aria-hidden />
          <h2
            id="deal-popup-title"
            className="font-heading text-base sm:text-xl font-bold text-foreground text-center leading-tight px-1 line-clamp-2"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            className="justify-self-end flex min-h-11 min-w-11 items-center justify-center rounded-full text-foreground hover:bg-[var(--border)] transition-colors touch-manipulation"
            aria-label={t('buttons.close')}
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          <p className="text-muted text-sm text-center mb-6">
            {config?.description?.trim() || t('dealPopup.descriptionFallback')}
          </p>
          <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-4">
            {products.map((product) => (
              <div key={product.id} className="min-w-0 w-full">
                <DealPopupProduct product={product} onNavigate={close} />
              </div>
            ))}
          </div>
          <div className="mt-6 pb-1 text-center">
            <Link
              href={shopDealsListHref('/shop')}
              onClick={close}
              className="inline-block px-6 py-2.5 bg-accent text-white font-heading font-semibold rounded-lg hover:opacity-90 transition-opacity text-sm"
            >
              {t('dealPopup.viewAllDeals')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function DealPopupProduct({ product, onNavigate }: { product: Product; onNavigate: () => void }) {
  const { locale, t } = useLocale()
  const saleActive = useSaleActive(product)
  const priceHuf = saleActive && product.discountPriceHuf ? product.discountPriceHuf : product.priceHuf
  const hasDiscount = saleActive && !!product.discountPriceHuf
  const salePercent = saleActive ? getSaleDiscountPercent(product) : null
  const productName = getProductName(product, locale)

  return (
    <Link
      href={`/termek/${product.slug}`}
      onClick={onNavigate}
      className="block min-w-0 w-full rounded-xl border border-[var(--border)] overflow-hidden hover:border-accent hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-[var(--card-bg)]"
    >
      <div className="relative w-full aspect-square bg-[var(--border)]">
        <SafeProductImage
          src={cdnCardUrl(product.image)}
          alt={productName}
          fit="cover"
          fill
          sizes="(max-width: 640px) 100vw, 33vw"
          optimize
        />
        {saleActive && (
          <span className="absolute top-2 left-2 rounded bg-discount text-white text-xs font-bold px-2 py-0.5 shadow-sm">
            {salePercent != null ? `-${salePercent}%` : t('status.deal')}
          </span>
        )}
        {saleActive && <SaleCountdown product={product} variant="overlay" />}
      </div>
      <div className="p-3">
        <h3 className="font-heading font-medium text-foreground text-sm line-clamp-2">
          {productName}
        </h3>
        <div className="mt-1 flex items-baseline gap-2 flex-wrap">
          {hasDiscount && (
            <span className="text-xs text-muted line-through">
              <StorefrontPrice huf={product.priceHuf} className="text-xs text-muted" showEuroHintOnHu={false} />
            </span>
          )}
          <StorefrontPrice
            huf={priceHuf}
            className={`font-semibold text-sm ${hasDiscount ? 'text-discount' : 'text-foreground'}`}
            hintClassName="text-xs text-muted font-normal"
          />
        </div>
      </div>
    </Link>
  )
}