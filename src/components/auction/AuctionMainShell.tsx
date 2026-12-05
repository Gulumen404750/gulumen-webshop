'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Shared auction marketplace content inset: dynamic top padding tracks
 * `--site-header-height` (ResizeObserver on AuctionHeader). Bottom padding
 * clears the fixed mobile tab bar.
 */
export function AuctionMainShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[var(--site-header-height)] pb-[calc(var(--auction-tab-bar-height,3.75rem)+env(safe-area-inset-bottom)+0.75rem)] md:pb-10">
      {children}
    </div>
  )
}