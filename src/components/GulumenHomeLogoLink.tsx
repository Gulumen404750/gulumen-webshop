'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { GULUMEN_HOME_PATH, isSamePath, scrollToPageTop } from '@/lib/gulumen-home-link'

/**
 * Kattintható Gulumen logó – csatorna szerinti főoldalra (`homePath`), kosár/session/locale/téma megmarad.
 */
export function GulumenHomeLogoLink({
  className,
  children,
  onNavigate,
  homePath = GULUMEN_HOME_PATH,
  ariaLabel = 'Gulumen kezdőlap',
}: {
  className?: string
  children: ReactNode
  onNavigate?: () => void
  homePath?: string
  ariaLabel?: string
}) {
  const pathname = usePathname()

  return (
    <Link
      href={homePath}
      className={className}
      aria-label={ariaLabel}
      onClick={() => {
        onNavigate?.()
        if (isSamePath(pathname, homePath)) {
          scrollToPageTop()
        }
      }}
    >
      {children}
    </Link>
  )
}