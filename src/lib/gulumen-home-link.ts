/** Webshop csatorna logó célja (hero kezdőlap). */
export const GULUMEN_HOME_PATH = '/' as const

export function isSamePath(pathname: string | null, homePath: string): boolean {
  if (!pathname) return false
  const norm = pathname.replace(/\/$/, '') || '/'
  const target = homePath.replace(/\/$/, '') || '/'
  return norm === target
}

export function scrollToPageTop(behavior: ScrollBehavior = 'smooth'): void {
  if (typeof window === 'undefined') return
  window.scrollTo({ top: 0, left: 0, behavior })
}