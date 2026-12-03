import {
  COINGATE_RECEIVE_CURRENCY,
  type CryptoPayCurrency,
} from '@/lib/coingate/assets'

export type CoingateCreateOrderBody = {
  title: string
  order_id: string
  price_amount: number
  price_currency: string
  pay_currency: CryptoPayCurrency
  receive_currency: typeof COINGATE_RECEIVE_CURRENCY
  callback_url: string
  cancel_url: string
  success_url: string
  token: string
}

export function buildCoingateCreateOrderPayload(params: {
  orderId: string
  totalHuf: number
  payCurrency: CryptoPayCurrency
  callbackUrl: string
  cancelUrl: string
  successUrl: string
  callbackToken: string
}): CoingateCreateOrderBody {
  return {
    title: `Gulumen rendelés ${params.orderId}`,
    order_id: params.orderId,
    price_amount: params.totalHuf,
    price_currency: 'HUF',
    pay_currency: params.payCurrency,
    receive_currency: COINGATE_RECEIVE_CURRENCY,
    callback_url: params.callbackUrl,
    cancel_url: params.cancelUrl,
    success_url: params.successUrl,
    token: params.callbackToken,
  }
}