/**
 * Aukciós licit / proxy hibaüzenetek a felhasználónak.
 * A UI és az API válaszok közös kódjai.
 */
const MESSAGES_HU: Record<string, string> = {
  unauthorized: 'Jelentkezz be a licitáláshoz.',
  session_user_missing:
    'A fiókod nem található az adatbázisban. Jelentkezz ki és be újra, vagy regisztrálj.',
  auction_not_public: 'Az aukciós piactér jelenleg nem fogad licitet (előnézeti mód).',
  invalid_json: 'Érvénytelen kérés.',
  validation: 'Add meg az összeget forintban.',
  not_found: 'A hirdetés nem található.',
  sale_mode_not_auction: 'Ez a hirdetés nem aukciós formátumú.',
  self_bid_forbidden: 'Saját hirdetésre nem licitálhatsz.',
  bid_too_low: 'A licit túl alacsony. Növeld az összeget a kiírt minimum fölé.',
  already_high_bidder:
    'Te vagy a vezető licitáló – emelj automatikus maximumot vagy várj egy másik licitet.',
  auction_not_active: 'Az aukció már nem aktív.',
  auction_ended: 'Az aukció lejárt.',
  bid_storage_failed: 'A licit mentése technikai hiba miatt sikertelen. Próbáld újra később.',
  proxy_failed: 'A robot licit beállítása sikertelen.',
  proxy_max_too_low:
    'Az automatikus maximum túl alacsony. Növeld legalább a következő megengedett licit összegére.',
  bid_failed: 'A licit sikertelen. Próbáld újra.',
  auction_terms_required:
    'A licitáláshoz, hirdetéshez és aukciós vásárláshoz fogadd el a Gulumen Aukció feltételeit.',
}

export type AuctionBidTranslateFn = (
  key: string,
  params?: Record<string, string | number>
) => string

export function auctionBidUserMessage(
  payload: { code?: string; error?: string; message?: string } | null | undefined,
  t?: AuctionBidTranslateFn
): string {
  if (!payload) {
    return resolveBidMessage('bid_failed', t)
  }
  if (payload.message && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim()
  }
  const key = payload.code ?? payload.error
  if (key) {
    return resolveBidMessage(key, t)
  }
  return resolveBidMessage('bid_failed', t)
}

function resolveBidMessage(code: string, t?: AuctionBidTranslateFn): string {
  if (t) {
    const i18nKey = `auction.bid.errors.${code}`
    const translated = t(i18nKey)
    if (translated !== i18nKey) return translated
    const fallbackKey = 'auction.bid.errors.bid_failed'
    const fallback = t(fallbackKey)
    if (fallback !== fallbackKey) return fallback
  }
  return MESSAGES_HU[code] ?? MESSAGES_HU.bid_failed
}

export function auctionBidErrorBody(
  code: string,
  message?: string
): { code: string; error: string; message: string } {
  const msg = message ?? MESSAGES_HU[code] ?? MESSAGES_HU.bid_failed
  return { code, error: code, message: msg }
}