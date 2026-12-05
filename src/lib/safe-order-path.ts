/** Megrendelés azonosító – `generateOrderId()` formátum (ord_timestamp_random). */
const SAFE_ORDER_ID = /^ord_[a-z0-9_]{8,80}$/i

export function parseSafeOrderId(raw: string | null | undefined): string | null {
  if (!raw) return null
  const id = raw.trim()
  if (!SAFE_ORDER_ID.test(id)) return null
  return id
}

/** Belső útvonal – csak allowlistelt order id esetén (open redirect ellen). */
export function safeOrderModificationPath(raw: string | null | undefined): string | null {
  const id = parseSafeOrderId(raw)
  if (!id) return null
  return `/rendelesek/${id}/modositas`
}