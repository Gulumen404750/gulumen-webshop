'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, PlusCircle, Gavel, User } from 'lucide-react'

const tabs = [
  { href: '/auction', icon: Home, label: 'Főoldal' },
  { href: '/auction/search', icon: Search, label: 'Keresés' },
  { href: '/auction/create', icon: PlusCircle, label: 'Eladás' },
  { href: '/profil/aukcio/licitjeim', icon: Gavel, label: 'Licitjeim' },
  { href: '/profil/aukcio', icon: User, label: 'Profil' },
]

export function AuctionMobileTabBar() {
  const pathname = usePathname()

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-[290] border-t border-violet-500/20 bg-[var(--background)]/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      aria-label="Aukció alsó menü"
    >
      <ul className="grid grid-cols-5 h-14">
        {tabs.map(({ href, icon: Icon, label }) => {
          const active = href === '/auction' ? pathname === '/auction' : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium ${
                  active ? 'text-violet-400' : 'text-muted'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}