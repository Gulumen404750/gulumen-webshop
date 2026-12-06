import { parseAuctionShippingOptions } from '@/lib/shipping/auction-shipping-options'

export function AuctionListingShippingSummary({ shippingOptions }: { shippingOptions: unknown | null }) {
  const opts = parseAuctionShippingOptions(shippingOptions)
  const note = opts.note?.trim()
  if (!opts.sellerOffersFreeShipping && !note) return null

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-2 text-sm">
      <h2 className="font-semibold text-foreground">Szállítás</h2>
      {opts.sellerOffersFreeShipping && (
        <p className="text-green-700 dark:text-green-400 font-medium">Az eladó ingyenes szállítást vállal.</p>
      )}
      {!opts.sellerOffersFreeShipping && (
        <p className="text-muted text-xs">
          A webshop 25 000 Ft ingyenes szállítási küszöbe erre a magánhirdetésre nem vonatkozik automatikusan.
        </p>
      )}
      {note && <p className="text-foreground whitespace-pre-wrap">{note}</p>}
    </section>
  )
}