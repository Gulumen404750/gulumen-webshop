'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AUCTION_BASE_PATH } from '@/lib/shop-routes'
import { useLocale } from '@/context/LocaleContext'

const links: { href: string; labelKey: string; exact?: boolean }[] = [
  { href: AUCTION_BASE_PATH, labelKey: 'channelNav.auctionBrowse', exact: true },
  { href: `${AUCTION_BASE_PATH}/categories`, labelKey: 'channelNav.auctionCategories' },
  { href: `${AUCTION_BASE_PATH}/outlet`, labelKey: 'channelNav.shopOutlet' },
  { href: `${AUCTION_BASE_PATH}/create`, labelKey: 'channelNav.auctionCreate' },
  { href: '/profil/aukcio/licitjeim', labelKey: 'channelNav.auctionMyBids' },
  { href: '/profil/aukcio/hirdeteseim', labelKey: 'channelNav.auctionMyListings' },
]

export function AuctionChannelNav() {
  const pathname = usePathname()
  const { t } = useLocale()

  return (
    <nav
      className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3 mb-4"
      aria-label={t('channelNav.auctionLabel')}
    >
      {links.map(({ href, labelKey, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
        return (
          <Link
            key={href}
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