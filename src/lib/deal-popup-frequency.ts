/**
 * „Akciók most” automatikus felugrás: ugyanabban a böngészőben
 * legfeljebb egyszer egy gördülő 24 órán belül.
 * Az idő az első tényleges megjelenéstől indul, bezárás nélkül is.
 */

export const DEAL_POPUP_SHOWN_AT_KEY = 'gulumen-deal-popup-shown-at'
/** Régi, munkamenetes némítás. Az E2E és a korábbi bezárás ezt írja. */
export const DEAL_POPUP_LEGACY_CLOSED_KEY = 'gulumen-deal-popup-closed'
export const DEAL_POPUP_COOLDOWN_MS = 24 * 60 * 60 * 1000

export type DealPopupStampStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function parseDealPopupShownAt(raw: string | null): number | null {
  if (raw == null) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  if (!Number.isFinite(n) || n <= 0) return null
  return n
}

/** Igaz, ha a mostani időpont még a megjelenéstől számított 24 órán belül van. */
export function isDealPopupWithinCooldown(shownAt: number | null, now: number): boolean {
  if (shownAt == null) return false
  return now - shownAt < DEAL_POPUP_COOLDOWN_MS
}

export function isDealPopupClosedInSession(store: { getItem(key: string): string | null } | null): boolean {
  if (!store) return false
  try {
    return store.getItem(DEAL_POPUP_LEGACY_CLOSED_KEY) === 'true'
  } catch {
    return false
  }
}

export function readDealPopupShownAt(store: DealPopupStampStore | null): number | null {
  if (!store) return null
  try {
    return parseDealPopupShownAt(store.getItem(DEAL_POPUP_SHOWN_AT_KEY))
  } catch {
    return null
  }
}

/**
 * Az első megjelenés időpontját menti. A 24 órás ablakon belül nem írja felül,
 * így a bezárás vagy egy későbbi lap nem tolja ki a következő felugrást.
 */
export function markDealPopupShown(store: DealPopupStampStore | null, now: number): void {
  if (!store) return
  const existing = readDealPopupShownAt(store)
  if (isDealPopupWithinCooldown(existing, now)) return
  try {
    store.setItem(DEAL_POPUP_SHOWN_AT_KEY, String(now))
  } catch {
    /* privát mód: a felugrás ettől a látogatástól nem tud tartósan elnémulni */
  }
}
