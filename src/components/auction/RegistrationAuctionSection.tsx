'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'
import { AUCTION_TERMS_PATH } from '@/lib/auction-terms'

type Props = {
  idPrefix?: string
  acceptAuctionTerms: boolean
  auctionEmailOutbid: boolean
  auctionEmailEndingFavorite: boolean
  onAcceptAuctionTermsChange: (value: boolean) => void
  onOutbidEmailChange: (value: boolean) => void
  onEndingFavoriteEmailChange: (value: boolean) => void
}

/**
 * Regisztráció: aukciós feltételek (opcionális itt, kötelező licit/hirdetés/vásárlás előtt)
 * + opcionális aukciós e-mail értesítések (később módosítható a profilon).
 */
export function RegistrationAuctionSection({
  idPrefix = 'reg-auction',
  acceptAuctionTerms,
  auctionEmailOutbid,
  auctionEmailEndingFavorite,
  onAcceptAuctionTermsChange,
  onOutbidEmailChange,
  onEndingFavoriteEmailChange,
}: Props) {
  const { t } = useLocale()
  const termsId = `${idPrefix}-auction-terms`
  const outbidId = `${idPrefix}-email-outbid`
  const endingId = `${idPrefix}-email-ending`

  return (
    <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        {t('register.auctionSectionTitle')}
      </p>

      <div className="flex items-start gap-3">
        <input
          id={termsId}
          type="checkbox"
          checked={acceptAuctionTerms}
          onChange={(e) => onAcceptAuctionTermsChange(e.target.checked)}
          className="mt-1 w-4 h-4 rounded border-[var(--border)] text-accent focus:ring-accent"
        />
        <label htmlFor={termsId} className="text-sm text-foreground cursor-pointer">
          {t('register.auctionTermsCheckbox')}{' '}
          <Link
            href={AUCTION_TERMS_PATH}
            className="text-accent underline underline-offset-2"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            {t('register.auctionTermsLink')}
          </Link>
          .
        </label>
      </div>

      <p className="text-xs text-muted pl-7">{t('register.auctionTermsHint')}</p>

      <div className="border-t border-[var(--border)] pt-3 space-y-3">
        <p className="text-sm font-medium text-foreground">{t('register.auctionEmailTitle')}</p>
        <div className="flex items-start gap-3">
          <input
            id={outbidId}
            type="checkbox"
            checked={auctionEmailOutbid}
            onChange={(e) => onOutbidEmailChange(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-[var(--border)] text-accent focus:ring-accent"
          />
          <label htmlFor={outbidId} className="text-sm text-foreground cursor-pointer">
            <span className="font-medium block">{t('auction.emailPrefs.outbidLabel')}</span>
            <span className="text-muted text-xs">{t('auction.emailPrefs.outbidHint')}</span>
          </label>
        </div>
        <div className="flex items-start gap-3">
          <input
            id={endingId}
            type="checkbox"
            checked={auctionEmailEndingFavorite}
            onChange={(e) => onEndingFavoriteEmailChange(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-[var(--border)] text-accent focus:ring-accent"
          />
          <label htmlFor={endingId} className="text-sm text-foreground cursor-pointer">
            <span className="font-medium block">{t('auction.emailPrefs.endingFavoriteLabel')}</span>
            <span className="text-muted text-xs">{t('auction.emailPrefs.endingFavoriteHint')}</span>
          </label>
        </div>
      </div>
    </div>
  )
}