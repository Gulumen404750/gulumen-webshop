'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCart } from '@/context/CartContext'
import { useLocale } from '@/context/LocaleContext'
import { useDisplayMoney } from '@/hooks/useDisplayMoney'
import { useProducts } from '@/context/ProductsContext'
import { getProductById as getProductByIdFromData } from '@/lib/data'
import { DeliveryWindowNote } from '@/components/DeliveryWindowNote'

/**
 * Mobil (< md): a Header alatt sticky sáv, ha van tétel a kosárban.
 * Felül rögzített – nem ütközik az alsó AI chat lebegő gombbal.
 */
export function MobileCartStickyBanner() {
  const { items, itemCount, totalHuf } = useCart()
  const { t } = useLocale()
  const { money } = useDisplayMoney()
  const { getProductById: getProductByIdFromContext } = useProducts()
  const getProductById = (id: string) => getProductByIdFromContext(id) ?? getProductByIdFromData(id)
  const pathname = usePathname()
  const onCartPage = pathname === '/kosar'

  if (itemCount <= 0) return null

  const formattedTotal = money(totalHuf)

  return (
    <div
      className="md:hidden sticky z-40 border-b border-[var(--border)] bg-[var(--card-bg)]/95 backdrop-blur-sm shadow-sm top-[var(--site-header-height)]"
      role="region"
      aria-label={t('cart.mobileStickyBannerAria')}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0">
          <p className="text-sm text-foreground truncate">
            {t('cart.mobileStickyBanner', { count: itemCount, total: formattedTotal })}
          </p>
          <DeliveryWindowNote
            products={items.map((item) => getProductById(item.productId))}
            className="text-xs text-muted"
          />
        </div>
        <Link
          href="/kosar"
          replace={onCartPage}
          className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-heading font-semibold text-white hover:opacity-90 transition-opacity"
        >
          {t('common.cart')}
        </Link>
      </div>
    </div>
  )
}
