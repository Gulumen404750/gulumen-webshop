import { prisma, isDbConfigured } from '@/lib/prisma'

export type VariantProfit = {
  sku: string
  priceHuf: number
  purchaseCostHuf: number
  marginHuf: number
  marginPercent: number
}

export function computeVariantProfit(priceHuf: number, purchaseCostHuf: number): VariantProfit | null {
  if (!Number.isFinite(priceHuf) || priceHuf < 0) return null
  if (!Number.isFinite(purchaseCostHuf) || purchaseCostHuf < 0) return null
  const marginHuf = priceHuf - purchaseCostHuf
  const marginPercent = priceHuf > 0 ? (marginHuf / priceHuf) * 100 : 0
  return {
    sku: '',
    priceHuf,
    purchaseCostHuf,
    marginHuf,
    marginPercent,
  }
}

export async function listShopVariantsForProduct(productId: string) {
  if (!isDbConfigured()) return []
  return prisma.shopProductVariant.findMany({
    where: { productId, active: true },
    orderBy: { size: 'asc' },
  })
}