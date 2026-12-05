'use client'

import { useLayoutEffect, type RefObject } from 'react'

/**
 * Keeps CSS `--site-header-height` in sync with the measured sticky header height
 * (mobile two-row shop/auction headers included).
 */
export function useSyncSiteHeaderHeight(
  headerRef: RefObject<HTMLElement | null>,
  cssVar = '--site-header-height'
) {
  useLayoutEffect(() => {
    const el = headerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const apply = () => {
      const h = Math.ceil(el.getBoundingClientRect().height)
      if (h > 0) document.documentElement.style.setProperty(cssVar, `${h}px`)
    }

    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    window.addEventListener('resize', apply)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', apply)
    }
  }, [cssVar, headerRef])
}