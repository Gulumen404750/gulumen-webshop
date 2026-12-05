import { getConfiguredHufPerEur } from '@/lib/euro-rate'
import type { CryptoPayCurrency } from '@/lib/coingate/assets'

/** Sandbox/demo: becsült HUF/kriptó – nem befektetési tanács; élesben CoinGate adja meg. */
const DEMO_HUF_PER_COIN: Record<CryptoPayCurrency, number> = {
  BTC: 18_000_000,
  ETH: 1_200_000,
  SOL: 65_000,
  USDC: Math.round(getConfiguredHufPerEur() / 100),
  USDT: Math.round(getConfiguredHufPerEur() / 100),
}

export function estimateCryptoPayAmount(params: {
  totalHuf: number
  currency: CryptoPayCurrency
}): string {
  const rate = DEMO_HUF_PER_COIN[params.currency]
  if (!rate || rate <= 0) return '0'
  const units = params.totalHuf / rate
  const decimals = params.currency === 'BTC' ? 8 : params.currency === 'ETH' ? 6 : 4
  return units.toFixed(decimals)
}