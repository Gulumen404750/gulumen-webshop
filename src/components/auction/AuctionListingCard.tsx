'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { minimumNextBidHuf } from '@/lib/auction-increment'
import type { AuctionListingCardData } from '@/lib/auction-catalog'
import { buildAuctionListingGallery } from '@/lib/auction-listing-images'
import { normalizeImageUrl } from '@/lib/product-images'
import { AuctionMoneyLine } from '@/components/auction/AuctionMoneyLine'

function formatCountdown(endsAt: string): string {
  const end = new Date(endsAt).getTime()
  const diff = Math.max(0, end - Date.now())
  const s = Math.floor(diff / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (d > 0) return `${d}n ${h}ó ${m}p`
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

type Props = {
  listing: AuctionListingCardData
  /** Eladói profil oldalon ne ismételjük a fejléc alatt. */
  showSellerMeta?: boolean
}

export function AuctionListingCard({ listing, showSellerMeta = true }: Props) {
  const [countdown, setCountdown] = useState(() => formatCountdown(listing.endsAt))
  const isFixed = listing.saleMode === 'fixed_price'
  const hasBids = listing.bidCount > 0
  const current = isFixed
    ? listing.startPriceHuf
    : hasBids
      ? listing.currentPriceHuf
      : listing.startPriceHuf
  const nextBid = isFixed
    ? 0
    : minimumNextBidHuf(
        listing.currentPriceHuf,
        listing.startPriceHuf,
        hasBids,
        listing.bidIncrementHuf
      )

  useEffect(() => {
    if (isFixed) return
    const id = setInterval(() => setCountdown(formatCountdown(listing.endsAt)), 1000)
    return () => clearInterval(id)
  }, [listing.endsAt, isFixed])

  const gallery = buildAuctionListingGallery(listing.coverImage, listing.images)
  const official = listing.listingKind === 'official'
  const [watched, setWatched] = useState(false)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgIndex, setImgIndex] = useState(0)
  const [logoFallback, setLogoFallback] = useState(false)
  const imgSrc =
    logoFallback || gallery.length === 0
      ? '/icon.png'
      : normalizeImageUrl(gallery[Math.min(imgIndex, gallery.length - 1)]!)

  useEffect(() => {
    setImgIndex(0)
    setLogoFallback(false)
    setImgLoaded(false)
  }, [listing.id, listing.coverImage, listing.images])

  async function toggleWatch() {
    const res = await fetch(
      watched
        ? `/api/me/auction/watchlist?listingId=${encodeURIComponent(listing.id)}`
        : '/api/me/auction/watchlist',
      {
        method: watched ? 'DELETE' : 'POST',
        headers: watched ? undefined : { 'Content-Type': 'application/json' },
        body: watched ? undefined : JSON.stringify({ listingId: listing.id }),
      }
    )
    if (res.status === 401) {
      window.location.href = '/profil?login=1'
      return
    }
    if (res.ok) setWatched((w) => !w)
  }

  return (
    <article className="group rounded-xl sm:rounded-2xl border border-violet-500/15 bg-[var(--card-bg)] overflow-hidden hover:border-violet-400/40 transition-shadow hover:shadow-lg hover:shadow-violet-500/10 h-full flex flex-col">
      <div className="relative aspect-[4/3] bg-violet-950/20 dark:bg-black/25">
        {!imgLoaded && <div className="absolute inset-0 animate-pulse bg-[var(--border)]/60" aria-hidden />}
        <Link href={`/auction/${listing.id}`}>
          <Image
            src={imgSrc}
            alt=""
            fill
            className={`object-cover transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
            sizes="(max-width:768px) 50vw, 25vw"
            unoptimized
            key={imgSrc}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              if (imgIndex + 1 < gallery.length) {
                setImgIndex((i) => i + 1)
                setImgLoaded(false)
                return
              }
              setLogoFallback(true)
              setImgLoaded(true)
            }}
          />
        </Link>
        {official && (
          <span className="absolute top-2 left-2 rounded-md bg-violet-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
            Gulumen
          </span>
        )}
        <button
          type="button"
          className="absolute top-2 right-2 p-2 rounded-full bg-black/50 text-white"
          aria-label="Kedvencek"
          onClick={toggleWatch}
        >
          <Heart className={`w-4 h-4 ${watched ? 'fill-red-500 text-red-500' : ''}`} />
        </button>
        {!isFixed ? (
          <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-1 text-xs font-mono text-white tabular-nums">
            {countdown}
          </span>
        ) : (
          <span className="absolute bottom-2 left-2 rounded-md bg-violet-600/90 px-2 py-1 text-[10px] font-semibold text-white">
            Fix ár
          </span>
        )}
      </div>
      <div className="p-2.5 sm:p-4 space-y-1.5 sm:space-y-2 flex-1 flex flex-col">
        <Link href={`/auction/${listing.id}`} className="font-semibold text-sm sm:text-base text-foreground line-clamp-2 group-hover:text-violet-500 dark:group-hover:text-violet-300">
          {listing.title}
        </Link>
        {showSellerMeta && listing.sellerProfileId && listing.sellerName && (
          <p className="text-xs sm:text-sm leading-snug">
            <span className="text-muted font-medium">Eladó: </span>
            <Link
              href={`/auction/seller/${listing.sellerProfileId}`}
              className="font-semibold text-violet-700 underline underline-offset-2 hover:text-violet-600 dark:text-violet-300"
            >
              {listing.sellerName}
            </Link>
            {listing.sellerRatingAvg != null && (
              <span className="text-muted" aria-label={`Átlag ${listing.sellerRatingAvg.toFixed(1)} csillag`}>
                {' '}
                · ★ {listing.sellerRatingAvg.toFixed(1)}
              </span>
            )}
          </p>
        )}
        {(listing.brand || listing.size) && (
          <p className="text-xs text-muted">
            {[listing.brand, listing.size && `Méret: ${listing.size}`].filter(Boolean).join(' · ')}
          </p>
        )}
        {listing.conditionLabel && <p className="text-xs text-muted">Állapot: {listing.conditionLabel}</p>}
        <div className="flex justify-between items-end pt-1">
          <div>
            <p className="text-lg font-bold text-foreground">
              <AuctionMoneyLine amountMinor={current} currency={listing.currency} />
            </p>
            {!isFixed && (
              <p className="text-xs text-muted">
                Következő: <AuctionMoneyLine amountMinor={nextBid} currency={listing.currency} />
              </p>
            )}
          </div>
          {!isFixed && <p className="text-xs text-muted">{listing.bidCount} licit</p>}
        </div>
        <div className="flex gap-2 pt-2 mt-auto">
          <Link
            href={`/auction/${listing.id}`}
            className="flex-1 text-center rounded-xl bg-violet-600 text-white text-sm font-semibold py-2"
          >
            {isFixed ? 'Megveszem' : 'Licitálás'}
          </Link>
        </div>
      </div>
    </article>
  )
}