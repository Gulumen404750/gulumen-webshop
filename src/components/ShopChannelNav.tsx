'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { shopListPath } from '@/lib/shop-routes'
import { useLocale } from '@/context/LocaleContext'

const links: { segment: 'all' | '3d-printing' | 'outlet'; labelKey: string }[] = [
  { segment: 'all', labelKey: 'channelNav.shopAll' },
  { segment: '3d-printing', labelKey: 'channelNav.shop3d' },
  { segment: 'outlet', labelKey: 'channelNav.shopOutlet' },
]

export function ShopChannelNav() {
  const pathname = usePathname()
  const { t } = useLocale()

  return (
    <nav
      className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3 mb-4"
      aria-label={t('channelNav.shopLabel')}
    >
      {links.map(({ segment, labelKey }) => {
        const href = shopListPath(segment)
        const active =
          segment === 'all'
            ? pathname === '/shop' || pathname === '/termekek'
            : pathname === href
        return (
          <Link
            key={segment}
            href={href}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
              active
                ? 'bg-foreground text-background'
                : 'bg-[var(--muted-bg)] text-foreground hover:opacity-90'
            }`}
          >
            {t(labelKey)}
          </Link>
        )
      })}
    </nav>
  )
}