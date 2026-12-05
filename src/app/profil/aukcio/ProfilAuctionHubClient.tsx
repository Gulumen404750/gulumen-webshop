'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

const linkKeys = [
  { href: '/profil/aukcio/licitjeim', key: 'auction.profile.myBids' },
  { href: '/profil/aukcio/hirdeteseim', key: 'auction.profile.myListings' },
  { href: '/profil/aukcio/vasarlas', key: 'auction.profile.won' },
  { href: '/profil/aukcio/tomeges-feltoltes', key: 'auction.profile.bulkUpload' },
  { href: '/profil/aukcio/osszevont-szallitas', key: 'auction.profile.shippingBundles' },
  { href: '/profil/aukcio/ertesitesek', key: 'auction.nav.notifications' },
  { href: '/profil/aukcio/piszkozataim', key: 'auction.draft.myDrafts' },
  { href: '/auction/create', key: 'auction.profile.create' },
] as const

export function ProfilAuctionHubClient() {
  const { t } = useLocale()
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-heading text-2xl font-bold mb-2">{t('auction.profile.title')}</h1>
      <p className="text-muted text-sm mb-8">{t('auction.profile.subtitle')}</p>
      <ul className="space-y-3">
        {linkKeys.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="block rounded-lg border border-[var(--border)] px-4 py-3 hover:border-accent"
            >
              {t(l.key)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}