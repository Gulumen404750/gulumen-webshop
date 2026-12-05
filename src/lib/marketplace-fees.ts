import { prisma, isDbConfigured } from '@/lib/prisma'

export type MarketplaceFeeConfig = {
  sellerPercent: number
  buyerPercent: number
}

const DEFAULT_FEES: MarketplaceFeeConfig = { sellerPercent: 5, buyerPercent: 0 }
const SETTING_KEY = 'marketplace.fee_config'

export async function getMarketplaceFeeConfig(): Promise<MarketplaceFeeConfig> {
  if (!isDbConfigured()) return DEFAULT_FEES
  try {
    const row = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })
    if (!row?.value) return DEFAULT_FEES
    const parsed = JSON.parse(row.value) as Partial<MarketplaceFeeConfig>
    return {
      sellerPercent: typeof parsed.sellerPercent === 'number' ? parsed.sellerPercent : DEFAULT_FEES.sellerPercent,
      buyerPercent: typeof parsed.buyerPercent === 'number' ? parsed.buyerPercent : DEFAULT_FEES.buyerPercent,
    }
  } catch {
    return DEFAULT_FEES
  }
}

export async function setMarketplaceFeeConfig(config: MarketplaceFeeConfig): Promise<void> {
  if (!isDbConfigured()) return
  await prisma.setting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: JSON.stringify(config) },
    update: { value: JSON.stringify(config) },
  })
}

export function computeMarketplaceFees(
  finalPriceHuf: number,
  config: MarketplaceFeeConfig = DEFAULT_FEES
): { sellerFeeHuf: number; buyerFeeHuf: number } {
  const sellerFeeHuf = Math.round((finalPriceHuf * config.sellerPercent) / 100)
  const buyerFeeHuf = Math.round((finalPriceHuf * config.buyerPercent) / 100)
  return { sellerFeeHuf, buyerFeeHuf }
}