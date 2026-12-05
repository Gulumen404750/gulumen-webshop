import Link from 'next/link'

const links = [
  { href: '/profil/aukcio/licitjeim', label: 'Licitjeim' },
  { href: '/profil/aukcio/hirdeteseim', label: 'Saját aukcióim (eladó)' },
  { href: '/profil/aukcio/vasarlas', label: 'Megnyert tételek / fizetés' },
  { href: '/auction/create', label: 'Új aukció létrehozása' },
]

export default function ProfilAuctionHubPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-heading text-2xl font-bold mb-2">Aukciós fiók</h1>
      <p className="text-muted text-sm mb-8">
        A fix áras shop rendeléseitől elkülönített vevői és eladói felület.
      </p>
      <ul className="space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="block rounded-lg border border-[var(--border)] px-4 py-3 hover:border-accent">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}