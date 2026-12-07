import Link from 'next/link'

type Props = {
  listingId: string
  showingTranslation: boolean
  disclaimer: string
  viewOriginalLabel: string
  viewTranslationLabel: string
}

export function AuctionListingTranslationBanner({
  listingId,
  showingTranslation,
  disclaimer,
  viewOriginalLabel,
  viewTranslationLabel,
}: Props) {
  if (showingTranslation) {
    return (
      <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 px-3 py-2 text-xs sm:text-sm space-y-1.5">
        <p className="text-muted">{disclaimer}</p>
        <Link
          href={`/auction/${listingId}?view=original`}
          className="font-semibold text-violet-700 underline underline-offset-2 dark:text-violet-300"
        >
          {viewOriginalLabel}
        </Link>
      </div>
    )
  }

  return (
    <p>
      <Link
        href={`/auction/${listingId}`}
        className="text-sm font-semibold text-violet-700 underline underline-offset-2 dark:text-violet-300"
      >
        {viewTranslationLabel}
      </Link>
    </p>
  )
}