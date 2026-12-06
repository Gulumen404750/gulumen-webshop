import Link from 'next/link'

export function AuctionFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--card-bg)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-sm text-muted">
        <p className="font-heading font-semibold text-foreground mb-2">GULUMEN AUCTION</p>
        <p className="mb-4 max-w-xl">
          Önálló aukciós piactér – a fix áras webshop kosarától és fizetésétől elkülönítve.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/auction" className="hover:text-accent">
            Főoldal
          </Link>
          <Link href="/auction/categories" className="hover:text-accent">
            Kategóriák
          </Link>
          <Link href="/auction/create?new=1" className="hover:text-accent">
            Termék eladása
          </Link>
          <Link href="/shop" className="hover:text-accent">
            Gulumen Shop
          </Link>
          <Link href="/kapcsolat" className="hover:text-accent">
            Kapcsolat
          </Link>
        </div>
        <p className="mt-6 text-xs">© {new Date().getFullYear()} Gulumen</p>
      </div>
    </footer>
  )
}