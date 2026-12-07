'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'
import { AUCTION_TERMS_VERSION } from '@/lib/auction-terms'

export default function AuctionTermsPage() {
  const { t } = useLocale()

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <nav className="text-sm text-muted">
        <Link href="/auction" className="text-accent hover:underline">
          Gulumen Aukció
        </Link>
        <span className="mx-2">/</span>
        <span>{t('auction.terms.pageTitle')}</span>
      </nav>
      <h1 className="font-heading text-2xl font-bold text-foreground">{t('auction.terms.pageTitle')}</h1>
      <p className="text-sm text-muted">
        {t('auction.terms.versionLabel')}: <code>{AUCTION_TERMS_VERSION}</code>
      </p>
      <div className="space-y-4 text-sm text-foreground leading-relaxed">
        <p>{t('auction.terms.intro')}</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>{t('auction.terms.bulletBrowse')}</li>
          <li>{t('auction.terms.bulletTransact')}</li>
          <li>{t('auction.terms.bulletFees')}</li>
          <li>{t('auction.terms.bulletDisputes')}</li>
        </ul>
        <p className="text-sm text-muted border-l-4 border-amber-500/60 pl-4">
          {t('auction.terms.legalDraftNotice')}
        </p>
      </div>
    </div>
  )
}