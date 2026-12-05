import { isCoingateBtcEnabled, isCoingateUsdtEnabled } from '@/lib/coingate/config'

/** Alapértelmezett fizetési eszközök (CoinGate pay_currency). */
export const DEFAULT_CRYPTO_PAY_CURRENCIES = ['SOL', 'ETH', 'USDC'] as const

export type CryptoPayCurrency =
  | (typeof DEFAULT_CRYPTO_PAY_CURRENCIES)[number]
  | 'BTC'
  | 'USDT'

/** Mindig DO_NOT_CONVERT – a befolyó kriptó tokenben marad, nem vált EUR SEPA-ra. */
export const COINGATE_RECEIVE_CURRENCY = 'DO_NOT_CONVERT' as const

export function listAllowedPayCurrencies(): CryptoPayCurrency[] {
  const base: CryptoPayCurrency[] = [...DEFAULT_CRYPTO_PAY_CURRENCIES]
  if (isCoingateBtcEnabled()) {
    base.push('BTC')
  }
  if (isCoingateUsdtEnabled()) {
    base.push('USDT')
  }
  return base
}

export function normalizePayCurrency(raw: string): CryptoPayCurrency | null {
  const upper = raw.trim().toUpperCase()
  const allowed = listAllowedPayCurrencies()
  if (allowed.includes(upper as CryptoPayCurrency)) {
    return upper as CryptoPayCurrency
  }
  return null
}