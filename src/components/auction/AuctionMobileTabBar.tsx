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
      <ul className="grid grid-cols-5 h-[3.75rem]">
        {tabs.map(({ href, icon: Icon, label }) => {
          const active = href === '/auction' ? pathname === '/auction' : pathname.startsWith(href)
          const sell = href === '/auction/create'
          return (
            <li key={href} className={sell ? 'relative' : undefined}>
              <Link
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-semibold ${
                  sell
                    ? 'text-white'
                    : active
                      ? 'text-violet-500 dark:text-violet-400'
                      : 'text-muted'
                }`}
              >
                <span
                  className={
                    sell
                      ? 'flex items-center justify-center w-11 h-11 -mt-5 rounded-full bg-violet-600 shadow-lg shadow-violet-600/40 border-4 border-[var(--background)]'
                      : undefined
                  }
                >
                  <Icon className={sell ? 'w-6 h-6' : 'w-5 h-5'} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}