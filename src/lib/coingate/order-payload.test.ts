import { describe, expect, it } from 'vitest'
import { buildCoingateCreateOrderPayload } from '@/lib/coingate/order-payload'
import { COINGATE_RECEIVE_CURRENCY } from '@/lib/coingate/assets'

describe('buildCoingateCreateOrderPayload', () => {
  it('mindig DO_NOT_CONVERT receive_currency és HUF price', () => {
    const payload = buildCoingateCreateOrderPayload({
      orderId: 'ORD-1',
      totalHuf: 12500,
      payCurrency: 'SOL',
      callbackUrl: 'https://example.com/api/coingate/webhook',
      cancelUrl: 'https://example.com/fizetes',
      successUrl: 'https://example.com/fizetes/siker',
      callbackToken: 'secret-token',
    })

    expect(payload.receive_currency).toBe(COINGATE_RECEIVE_CURRENCY)
    expect(payload.price_currency).toBe('HUF')
    expect(payload.price_amount).toBe(12500)
    expect(payload.pay_currency).toBe('SOL')
    expect(payload.token).toBe('secret-token')
    expect(payload.order_id).toBe('ORD-1')
  })
})