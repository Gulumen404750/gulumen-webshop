'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useRef, useEffect } from 'react'
import { Search, Bell, User, Menu, X, Heart } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { GulumenChannelSwitcher } from '@/components/channel/GulumenChannelSwitcher'
import { GulumenLogo } from '@/components/GulumenLogo'
import { GulumenHomeLogoLink } from '@/components/GulumenHomeLogoLink'
import { AUCTION_BASE_PATH } from '@/lib/shop-routes'
import { LOCALES, type Locale } from '@/i18n/locales'
import { ThemePreferenceMenu } from '@/components/ThemePreferenceMenu'
import { useSyncSiteHeaderHeight } from '@/hooks/useSyncSiteHeaderHeight'
import { AuctionBetaBanner } from '@/components/auction/AuctionBetaBanner'
import { WishlistNavLink } from '@/components/WishlistNavLink'
import { AuctionMessagesNavLink } from '@/components/auction/AuctionMessagesNavLink'
import { wishlistPageHref } from '@/lib/wishlist-page-tabs'
import { VisitorCurrencyMenu } from '@/components/VisitorCurrencyMenu'

export function AuctionHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, locale, setLocale } = useLocale()
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const langRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [betaActive, setBetaActive] = useState(false)
  const [compact, setCompact] = useState(false)
  const lastScrollY = useRef(0)
  useSyncSiteHeaderHeight(headerRef)

  const showChromeRows = !compact || menuOpen

  useEffect(() => {
    let cancelled = false
    fetch('/api/auction/public-config')
      .then((r) => r.json())
      .then((d: { beta?: boolean }) => {
        if (!cancelled) setBetaActive(Boolean(d.beta))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setCompact(false)
    lastScrollY.current = 0
  }, [pathname])

  useEffect(() => {
    function onScroll() {
      if (menuOpen) return
      const y = window.scrollY
      if (y < 24) {
        setCompact(false)
        lastScrollY.current = y
        return
      }
      const delta = y - lastScrollY.current
      if (delta > 6) setCompact(true)
      else if (delta < -6) setCompact(false)
      lastScrollY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [menuOpen])

  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const h = Math.ceil(el.getBoundingClientRect().height)
    if (h > 0) document.documentElement.style.setProperty('--site-header-height', `${h}px`)
  }, [compact, menuOpen, betaActive])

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
    { href: '/auction/categories', labelKey: 'auction.nav.categories' as const },
    { href: '/auction/search?sort=ending', labelKey: 'auction.nav.endingSoon' as const },
    { href: '/profil/aukcio/licitjeim', labelKey: 'auction.nav.myBids' as const },
    { href: '/profil/aukcio/vasarlas', labelKey: 'auction.nav.won' as const },
  ]

  return (
    <header
      ref={headerRef}
      className="fixed top-0 inset-x-0 z-[300] border-b border-violet-500/20 shadow-lg bg-[var(--background)] dark:bg-[#0c1222] transition-[box-shadow] duration-200"
    >
      {betaActive && (
        <div
          className={`overflow-hidden transition-[max-height,opacity] duration-200 ease-out ${
            showChromeRows ? 'max-h-32 opacity-100' : 'max-h-0 opacity-0 pointer-events-none'
          }`}
          aria-hidden={!showChromeRows}
        >
          <AuctionBetaBanner />
        </div>
      )}
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Sor 1: brand + keresés (lg+) / ikonok */}
        <div className="flex items-center gap-2 h-14 min-w-0">
          <GulumenHomeLogoLink
            homePath={AUCTION_BASE_PATH}
            ariaLabel="Gulumen Aukció kezdőlap"
            className="flex items-center gap-2 shrink-0 min-w-0"
            onNavigate={() => setMenuOpen(false)}
          >
            <span className="flex w-9 h-9 items-center justify-center rounded-full bg-violet-600/15 border border-violet-400/30 shrink-0">
              <GulumenLogo size={36} priority />
            </span>
            <span className="font-heading font-bold text-sm text-foreground hidden sm:inline truncate max-w-[9rem] md:max-w-none">
              GULUMEN <span className="text-violet-500 dark:text-violet-400">AUCTION</span>
              {betaActive && (
                <span className="ml-1.5 align-middle inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/40">
                  BÉTA
                </span>
              )}
            </span>
          </GulumenHomeLogoLink>

          <form onSubmit={onSearch} className="hidden lg:flex flex-1 min-w-0 max-w-2xl mx-auto">
            <AuctionSearchField query={query} setQuery={setQuery} placeholder={t('auction.searchPlaceholder')} submitLabel={t('auction.searchSubmit')} />
          </form>

          <div className="flex items-center gap-0.5 shrink-0 ml-auto">
            <div ref={langRef} className="relative">
              <button
                type="button"
                className="px-2 py-1.5 text-xs font-medium rounded-lg text-muted hover:text-foreground"
                onClick={() => setLangOpen((o) => !o)}
                aria-expanded={langOpen}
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
            <VisitorCurrencyMenu />
            <WishlistNavLink
              tab="auction"
              className="hidden md:flex p-2 rounded-lg text-muted hover:text-violet-500"
              onNavigate={() => setMenuOpen(false)}
            />
            <AuctionMessagesNavLink
              className="flex p-2 rounded-lg text-muted hover:text-violet-500"
              onNavigate={() => setMenuOpen(false)}
            />
            <Link href="/profil/aukcio/ertesitesek" className="p-2 rounded-lg text-muted hover:text-violet-500" aria-label={t('auction.nav.notifications')}>
              <Bell className="w-5 h-5" />
            </Link>
            <Link href="/profil/aukcio" className="p-2 rounded-lg text-muted hover:text-violet-500" aria-label={t('auction.nav.profile')}>
              <User className="w-5 h-5" />
            </Link>
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg text-muted"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t('buttons.close') : t('nav.menu')}
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <ThemePreferenceMenu variant="popover" className="hidden sm:block" />
          </div>
        </div>

        {/* Sor 2: egyetlen felületváltó */}
        <div className="border-t border-violet-500/10 py-2">
          <GulumenChannelSwitcher active="auction" />
        </div>

        {/* Sor 3: mobil keresés (görgetéskor összecsuk) */}
        <div
          className={`lg:hidden overflow-hidden transition-[max-height,opacity] duration-200 ease-out ${
            showChromeRows ? 'max-h-24 opacity-100 pb-2' : 'max-h-0 opacity-0 pointer-events-none'
          }`}
          aria-hidden={!showChromeRows}
        >
          <form onSubmit={onSearch}>
            <AuctionSearchField query={query} setQuery={setQuery} placeholder={t('auction.searchPlaceholder')} submitLabel={t('auction.searchSubmit')} />
          </form>
        </div>
      </div>

      {menuOpen && (
        <nav className="lg:hidden border-t border-violet-500/20 px-4 py-3 space-y-1 bg-[var(--background)] dark:bg-[#0c1222] max-h-[70vh] overflow-y-auto">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="block py-2 text-sm font-medium">
              {t(item.labelKey)}
            </Link>
          ))}
          <Link
            href={wishlistPageHref('auction')}
            className="flex items-center gap-2 py-3 text-sm font-medium"
            onClick={() => setMenuOpen(false)}
          >
            <Heart className="w-5 h-5" />
            {t('wishlist.title')}
          </Link>
          <AuctionMessagesNavLink
            layout="menu"
            className="flex items-center gap-2 py-3 text-sm font-medium"
            onNavigate={() => setMenuOpen(false)}
          />
          <Link href="/auction/create?new=1" className="block py-3 text-center rounded-xl bg-violet-600 text-white font-semibold">
            {t('auction.cta.sell')}
          </Link>
          <div className="border-t border-violet-500/20 mt-3 pt-3">
            <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {t('theme.sectionLabel')}
            </p>
            <ThemePreferenceMenu variant="list" onChosen={() => setMenuOpen(false)} />
          </div>
        </nav>
      )}
    </header>
  )
}

function AuctionSearchField({
  query,
  setQuery,
  placeholder,
  submitLabel,
}: {
  query: string
  setQuery: (v: string) => void
  placeholder: string
  submitLabel: string
}) {
  return (
    <div className="flex w-full items-center rounded-2xl border border-violet-500/25 bg-[var(--card-bg)] focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20">
      <Search className="w-5 h-5 text-violet-500 ml-3 shrink-0" aria-hidden />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted outline-none"
      />
      <button type="submit" className="px-3 sm:px-4 py-2 text-sm font-semibold text-violet-600 dark:text-violet-300 shrink-0">
        {submitLabel}
      </button>
    </div>
  )
}