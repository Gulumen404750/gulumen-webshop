/** Eredeti Gulumen kezdőlap (hero, animáció) – nem a /shop katalógus. */
export const GULUMEN_HOME_PATH = '/' as const

export function scrollToPageTop(behavior: ScrollBehavior = 'smooth'): void {
  if (typeof window === 'undefined') return
  window.scrollTo({ top: 0, left: 0, behavior })
}