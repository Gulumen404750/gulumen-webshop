import type { CryptoPayCurrency } from '@/lib/coingate/assets'

export type CryptoNetworkId =
  | 'bitcoin'
  | 'ethereum'
  | 'solana'
  | 'polygon'
  | 'tron'
  | 'base'

export type CryptoNetworkOption = {
  id: CryptoNetworkId
  labelHu: string
  labelEn: string
  /** Becslés a vásárlói UI-hoz; a tényleges díjat a tárca / CoinGate határozza meg. */
  typicalFeeHintHu: string
  typicalFeeHintEn: string
  coingatePayCurrency: CryptoPayCurrency
}

const NETWORKS: Record<CryptoNetworkId, Omit<CryptoNetworkOption, 'coingatePayCurrency'>> = {
  bitcoin: {
    id: 'bitcoin',
    labelHu: 'Bitcoin hálózat',
    labelEn: 'Bitcoin network',
    typicalFeeHintHu: 'Változó hálózati díj (BTC)',
    typicalFeeHintEn: 'Variable network fee (BTC)',
  },
  ethereum: {
    id: 'ethereum',
    labelHu: 'Ethereum (ERC-20)',
    labelEn: 'Ethereum (ERC-20)',
    typicalFeeHintHu: 'Közepes–magas gáz (ETH / ERC-20)',
    typicalFeeHintEn: 'Medium–high gas (ETH / ERC-20)',
  },
  solana: {
    id: 'solana',
    labelHu: 'Solana',
    labelEn: 'Solana',
    typicalFeeHintHu: 'Alacsony díj (tipikus Solana)',
    typicalFeeHintEn: 'Low fees (typical Solana)',
  },
  polygon: {
    id: 'polygon',
    labelHu: 'Polygon (USDC)',
    labelEn: 'Polygon (USDC)',
    typicalFeeHintHu: 'Alacsony díj (Polygon)',
    typicalFeeHintEn: 'Low fees (Polygon)',
  },
  tron: {
    id: 'tron',
    labelHu: 'Tron (TRC-20)',
    labelEn: 'Tron (TRC-20)',
    typicalFeeHintHu: 'Alacsony díj (TRC-20 USDT)',
    typicalFeeHintEn: 'Low fees (TRC-20 USDT)',
  },
  base: {
    id: 'base',
    labelHu: 'Base (USDC)',
    labelEn: 'Base (USDC)',
    typicalFeeHintHu: 'Alacsony L2 díj (Base)',
    typicalFeeHintEn: 'Low L2 fees (Base)',
  },
}

/** UI: mely hálózatok választhatók adott coinhoz (CoinGate pay_currency továbbra is a coin ticker). */
export function networkOptionsForCurrency(currency: CryptoPayCurrency): CryptoNetworkOption[] {
  switch (currency) {
    case 'BTC':
      return [{ ...NETWORKS.bitcoin, coingatePayCurrency: 'BTC' }]
    case 'ETH':
      return [{ ...NETWORKS.ethereum, coingatePayCurrency: 'ETH' }]
    case 'SOL':
      return [{ ...NETWORKS.solana, coingatePayCurrency: 'SOL' }]
    case 'USDC':
      return [
        { ...NETWORKS.solana, coingatePayCurrency: 'USDC' },
        { ...NETWORKS.polygon, coingatePayCurrency: 'USDC' },
        { ...NETWORKS.base, coingatePayCurrency: 'USDC' },
        { ...NETWORKS.ethereum, coingatePayCurrency: 'USDC' },
      ]
    case 'USDT':
      return [
        { ...NETWORKS.tron, coingatePayCurrency: 'USDT' },
        { ...NETWORKS.ethereum, coingatePayCurrency: 'USDT' },
        { ...NETWORKS.solana, coingatePayCurrency: 'USDT' },
      ]
    default:
      return []
  }
}

/** CoinGate hosted checkout ~15 perc tipikus lejárat. */
export const CRYPTO_QUOTE_VALID_MINUTES = 15