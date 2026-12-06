'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { Home, Search, PlusCircle, Gavel, User } from 'lucide-react'
import { useSyncSiteHeaderHeight } from '@/hooks/useSyncSiteHeaderHeight'

const tabs = [
  { href: '/auction', icon: Home, label: 'Főoldal' },
  { href: '/auction/search', icon: Search, label: 'Keresés' },
  { href: '/auction/create?new=1', icon: PlusCircle, label: 'Eladás' },
  { href: '/profil/aukcio/licitjeim', icon: Gavel, label: 'Licitjeim' },
  { href: '/profil/aukcio', icon: User, label: 'Profil' },
]

export function AuctionMobileTabBar() {
  const pathname = usePathname()
  const navRef = useRef<HTMLElement>(null)
  useSyncSiteHeaderHeight(navRef, '--auction-tab-bar-height')

  return (
    <nav
      ref={navRef}
      className="md:hidden fixed bottom-0 inset-x-0 z-[290] border-t border-[var(--border)] bg-[var(--card-bg)] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] dark:bg-[#0c1222] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.55)] pb-[env(safe-area-inset-bottom)]"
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
                      ? 'flex items-center justify-center w-11 h-11 -mt-5 rounded-full bg-violet-600 shadow-lg shadow-violet-600/40 border-4 border-[var(--card-bg)] dark:border-[#0c1222]'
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