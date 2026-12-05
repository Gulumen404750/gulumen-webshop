'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { GULUMEN_HOME_PATH, scrollToPageTop } from '@/lib/gulumen-home-link'

/**
 * Kattintható Gulumen logó – mindig a fő kezdőlapra (`/`), kosár/auth/nyelv/téma megmarad.
 */
export function GulumenHomeLogoLink({
  className,
  children,
  onNavigate,
}: {
  className?: string
  children: ReactNode
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  return (
    <Link
      href={GULUMEN_HOME_PATH}
      className={className}
      aria-label="Gulumen kezdőlap"
      onClick={() => {
        onNavigate?.()
        if (pathname === GULUMEN_HOME_PATH) {
          scrollToPageTop()
        }
      }}
    >
      {children}
    </Link>
  )
}