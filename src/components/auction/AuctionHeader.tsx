'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useRef, useEffect } from 'react'
import { Search, Bell, User, Menu, X } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { GulumenChannelSwitcher } from '@/components/channel/GulumenChannelSwitcher'
import { LOCALES, type Locale } from '@/i18n/locales'
import { useTheme } from '@/context/ThemeContext'

export function AuctionHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, locale, setLocale } = useLocale()
  const { dark, toggleLightDark } = useTheme()
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const langRef = useRef<HTMLDivElement>(null)

  useEffect(() => setMenuOpen(false), [pathname])

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  function onSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    router.push(q ? `/auction/search?q=${encodeURIComponent(q)}` : '/auction/search')
  }

  const nav = [
    { href: '/auction/categories', label: 'Kategóriák' },
    { href: '/auction/search?sort=ending', label: 'Hamarosan lejár' },
    { href: '/profil/aukcio/licitjeim', label: 'Licitjeim' },
    { href: '/profil/aukcio/vasarlas', label: 'Megnyert' },
  ]

  return (
    <header className="fixed top-0 inset-x-0 z-[300] bg-gradient-to-b from-[#0f0a1a] to-[var(--background)] border-b border-violet-500/20 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex items-center gap-2 h-14 sm:h-16">
          <Link href="/auction" className="flex items-center gap-2 shrink-0 min-w-0">
            <span className="flex w-9 h-9 items-center justify-center rounded-full bg-violet-600/20 border border-violet-400/40">
              <Image src="/img/logo.png" alt="" width={36} height={36} className="rounded-full" unoptimized />
            </span>
            <span className="font-heading font-bold text-sm sm:text-base text-violet-100 hidden xs:inline truncate">
              GULUMEN <span className="text-violet-400">AUCTION</span>
            </span>
          </Link>

          <form onSubmit={onSearch} className="hidden md:flex flex-1 max-w-xl mx-3">
            <AuctionSearchField query={query} setQuery={setQuery} />
          </form>

          <div className="hidden xl:flex">
            <GulumenChannelSwitcher active="auction" className="max-w-xs" />
          </div>

          <AuctionNavLinks nav={nav} pathname={pathname} />

          <Link
            href="/auction/create"
            className="hidden sm:inline-flex ml-auto sm:ml-0 shrink-0 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold px-4 py-2 transition-colors"
          >
            Termék eladása
          </Link>

          <div className="flex items-center gap-1 shrink-0 ml-auto sm:ml-0">
            <div ref={langRef} className="relative">
              <button
                type="button"
                className="px-2 py-1.5 text-xs font-medium rounded-lg text-muted hover:text-foreground"
                onClick={() => setLangOpen((o) => !o)}
              >
                {locale.toUpperCase()}
              </button>
              {langOpen && (
                <ul className="absolute right-0 mt-1 py-1 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] shadow-lg z-50 min-w-[4rem]">
                  {LOCALES.map((l) => (
                    <li key={l}>
                      <button
                        type="button"
                        className="w-full px-3 py-1.5 text-left text-sm hover:bg-[var(--border)]"
                        onClick={() => {
                          setLocale(l as Locale)
                          setLangOpen(false)
                        }}
                      >
                        {l.toUpperCase()}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link href="/profil/aukcio" className="p-2 rounded-lg text-muted hover:text-violet-300" aria-label="Értesítések">
              <Bell className="w-5 h-5" />
            </Link>
            <Link href="/profil/aukcio" className="p-2 rounded-lg text-muted hover:text-violet-300" aria-label="Profil">
              <User className="w-5 h-5" />
            </Link>
            <button
              type="button"
              className="md:hidden p-2 rounded-lg text-muted"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Bezár' : 'Menü'}
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <button
              type="button"
              className="hidden md:flex p-2 rounded-lg text-muted"
              onClick={toggleLightDark}
              aria-label={dark ? 'Világos' : 'Sötét'}
            >
              {dark ? '☀' : '☾'}
            </button>
          </div>
        </div>

        <div className="md:hidden pb-2">
          <form onSubmit={onSearch}>
            <AuctionSearchField query={query} setQuery={setQuery} />
          </form>
        </div>

        <div className="xl:hidden border-t border-violet-500/10 py-2">
          <GulumenChannelSwitcher active="auction" />
        </div>
      </div>

      {menuOpen && (
        <nav className="md:hidden border-t border-violet-500/20 px-4 py-3 space-y-1 bg-[var(--background)]">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="block py-2 text-sm font-medium">
              {item.label}
            </Link>
          ))}
          <Link href="/auction/create" className="block py-3 text-center rounded-xl bg-violet-600 text-white font-semibold">
            Termék eladása
          </Link>
        </nav>
      )}
    </header>
  )
}

function AuctionSearchField({
  query,
  setQuery,
}: {
  query: string
  setQuery: (v: string) => void
}) {
  return (
    <div className="flex w-full items-center rounded-2xl border border-violet-500/30 bg-black/30 focus-within:border-violet-400">
      <Search className="w-5 h-5 text-violet-400 ml-3 shrink-0" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Keress az aukciós piactéren…"
        className="flex-1 bg-transparent px-3 py-2.5 text-sm outline-none"
      />
      <button type="submit" className="px-4 py-2 text-sm font-semibold text-violet-300">
        Keresés
      </button>
    </div>
  )
}

function AuctionNavLinks({
  nav,
  pathname,
}: {
  nav: { href: string; label: string }[]
  pathname: string
}) {
  return (
    <nav className="hidden lg:flex items-center gap-1 text-sm">
      {nav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`px-2 py-1 rounded-lg whitespace-nowrap ${
            pathname === item.href ? 'text-violet-300 bg-violet-500/10' : 'text-muted hover:text-foreground'
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}