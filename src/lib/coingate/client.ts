import { getCoingateApiBaseUrl, getCoingateApiToken } from '@/lib/coingate/config'
import type { CoingateCreateOrderBody } from '@/lib/coingate/order-payload'

export type CoingateOrderResponse = {
  id: number
  status: string
  price_amount: string | number
  price_currency: string
  pay_amount?: string | number | null
  pay_currency?: string | null
  receive_amount?: string | number | null
  receive_currency?: string | null
  payment_url?: string | null
  token?: string | null
}

export class CoingateApiError extends Error {
  readonly status: number
  readonly body: string

  constructor(message: string, status: number, body: string) {
    super(message)
    this.name = 'CoingateApiError'
    this.status = status
    this.body = body
  }
}

function authHeaders(): HeadersInit {
  const token = getCoingateApiToken()
  if (!token) {
    throw new CoingateApiError('COINGATE_API_TOKEN nincs beállítva', 501, '')
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
}

export async function coingateCreateOrder(body: CoingateCreateOrderBody): Promise<CoingateOrderResponse> {
  const res = await fetch(`${getCoingateApiBaseUrl()}/orders`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) {
    throw new CoingateApiError(
      `CoinGate order létrehozás sikertelen (${res.status})`,
      res.status,
      text
    )
  }
  return JSON.parse(text) as CoingateOrderResponse
}

/** Opcionális webhook utáni státusz ellenőrzés. */
export async function coingateFetchOrder(providerOrderId: string): Promise<CoingateOrderResponse | null> {
  const res = await fetch(`${getCoingateApiBaseUrl()}/orders/${encodeURIComponent(providerOrderId)}`, {
    method: 'GET',
    headers: authHeaders(),
  })
  if (res.status === 404) return null
  const text = await res.text()
  if (!res.ok) {
    throw new CoingateApiError(`CoinGate order lekérés sikertelen (${res.status})`, res.status, text)
  }
  return JSON.parse(text) as CoingateOrderResponse
}