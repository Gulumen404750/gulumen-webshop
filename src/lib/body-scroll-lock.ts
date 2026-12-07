/**
 * Központi body scroll lock (modálok). Csak a body overflow-ját állítja — az html-t nem,
 * így a natív görgetősáv és a laptop touchpad a dokumentumon marad.
 * Ref-count: több egyszerre nyitott panel is helyesen felold.
 */

let lockCount = 0

export function getBodyScrollLockCount(): number {
  return lockCount
}

export function acquireBodyScrollLock(): void {
  lockCount += 1
  if (typeof document === 'undefined') return
  if (lockCount !== 1) return

  const html = document.documentElement
  const body = document.body
  const scrollBar = window.innerWidth - html.clientWidth
  body.style.overflow = 'hidden'
  if (scrollBar > 0) {
    body.style.paddingRight = `${scrollBar}px`
  }
}

export function releaseBodyScrollLock(): void {
  lockCount = Math.max(0, lockCount - 1)
  if (typeof document === 'undefined') return
  if (lockCount !== 0) return

  const body = document.body
  body.style.overflow = ''
  body.style.paddingRight = ''
  // Biztonsági tisztítás: régi bugok után maradt html inline lock.
  document.documentElement.style.overflow = ''
}

/** Teszt / emergency: minden lock nullázása. */
export function resetBodyScrollLockForTests(): void {
  lockCount = 0
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
    document.documentElement.style.overflow = ''
  }
}