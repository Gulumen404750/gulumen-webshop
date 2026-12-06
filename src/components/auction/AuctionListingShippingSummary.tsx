import { parseAuctionShippingOptions } from '@/lib/shipping/auction-shipping-options'
import { summarizeOfferedDeliveryFees } from '@/lib/shipping/marketplace-shipping-catalog'

export function AuctionListingShippingSummary({ shippingOptions }: { shippingOptions: unknown | null }) {
  const opts = parseAuctionShippingOptions(shippingOptions)
  const offered = opts.offeredDeliveryMethods

  if (offered?.length) {
    const lines = summarizeOfferedDeliveryFees(offered)
    return (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-2 text-sm">
        <h2 className="font-semibold text-foreground">Szállítás</h2>
        <p className="text-muted text-xs">
          A vevő a termék árán felül fizeti a választott szállítás díját (fizetés előtt külön látható).
        </p>
        {lines.length > 0 ? (
          <ul className="space-y-1">
            {lines.map((line) => (
              <li key={line.label} className="flex justify-between gap-4">
                <span>{line.label}</span>
                <span className="font-medium tabular-nums">{line.feeHuf.toLocaleString('hu-HU')} Ft</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted text-xs">Az eladó vállalt módjai jelenleg nem érhetők el (futár bekötés hiányzik).</p>
        )}
        {opts.note?.trim() && <p className="text-foreground whitespace-pre-wrap pt-1">{opts.note.trim()}</p>}
      </section>
    )
  }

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