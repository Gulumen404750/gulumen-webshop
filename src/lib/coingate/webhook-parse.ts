/** CoinGate callback (POST) mezők – JSON vagy x-www-form-urlencoded. */
export type CoingateWebhookPayload = {
  id?: string | number
  status?: string
  token?: string
  price_amount?: string | number
  price_currency?: string
  pay_amount?: string | number | null
  pay_currency?: string | null
  receive_amount?: string | number | null
  receive_currency?: string | null
  underpaid_amount?: string | number | null
  overpaid_amount?: string | number | null
  /** Opcionális láncon lévő tx (ha a provider küldi). */
  lightning_network?: unknown
  [key: string]: unknown
}

export function normalizeCoingateStatus(raw: string | undefined): string {
  return (raw ?? 'unknown').trim().toLowerCase()
}

export function isCoingatePaidStatus(status: string): boolean {
  return normalizeCoingateStatus(status) === 'paid'
}

export async function parseCoingateWebhookBody(request: Request): Promise<CoingateWebhookPayload | null> {
  const contentType = request.headers.get('content-type') ?? ''
  try {
    if (contentType.includes('application/json')) {
      const json = (await request.json()) as unknown
      if (!json || typeof json !== 'object') return null
      return json as CoingateWebhookPayload
    }
    const text = await request.text()
    if (!text.trim()) return null
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const params = new URLSearchParams(text)
      const out: CoingateWebhookPayload = {}
      for (const [key, value] of params.entries()) {
        out[key] = value
      }
      return out
    }
    try {
      return JSON.parse(text) as CoingateWebhookPayload
    } catch {
      return null
    }
  } catch {
    return null
  }
}

export function providerOrderIdFromWebhook(payload: CoingateWebhookPayload): string | null {
  if (payload.id == null) return null
  return String(payload.id)
}