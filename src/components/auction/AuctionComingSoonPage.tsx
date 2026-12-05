import Link from 'next/link'
import { GulumenChannelSwitcher } from '@/components/channel/GulumenChannelSwitcher'

export function AuctionComingSoonPage({ staffPreview }: { staffPreview?: boolean }) {
  return (
    <div className="max-w-lg mx-auto text-center py-12 sm:py-20 space-y-6">
      <div className="flex justify-center">
        <GulumenChannelSwitcher active="auction" className="max-w-md" />
      </div>
      <h1 className="font-heading text-3xl font-bold text-foreground">Gulumen Auction – hamarosan</h1>
      <p className="text-muted text-sm sm:text-base leading-relaxed">
        Építjük a biztonságos licitálási és eladói piacteret. Addig is vásárolhatsz a{' '}
        <Link href="/shop" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
          Gulumen Webshopban
        </Link>
        .
      </p>
      {staffPreview && (
        <p className="text-xs text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-xl px-4 py-2">
          Admin előnézet aktív – a teljes aukciós felület csak jogosultsággal látható.
        </p>
      )}
      <Link
        href="/shop"
        className="inline-flex rounded-2xl bg-sky-500 text-white font-semibold px-6 py-3 hover:bg-sky-400"
      >
        Vissza a webshophoz
      </Link>
    </div>
  )
}