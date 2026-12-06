import type { Product } from '@/lib/data'
import { isSaleActive } from '@/lib/storefront-config'

export type AdminSalePhase = 'none' | 'scheduled' | 'running' | 'ended'

type SaleFields = {
  onSale: boolean
  discountPriceHuf?: number | null
  saleStartAt?: string | null
  saleEndAt?: string | null
}

/** Admin lista: akció jelölés a webshop futó szabályával (isSaleActive). */
export function getAdminSalePhase(product: SaleFields, now: Date = new Date()): AdminSalePhase {
  if (!product.onSale || product.discountPriceHuf == null) return 'none'
  const t = now.getTime()
  if (product.saleEndAt && t > new Date(product.saleEndAt).getTime()) return 'ended'
  if (product.saleStartAt && t < new Date(product.saleStartAt).getTime()) return 'scheduled'
  if (isSaleActive(product as Product, now)) return 'running'
  return 'ended'
}

export function adminSalePhaseLabel(phase: AdminSalePhase): string {
  switch (phase) {
    case 'running':
      return 'Futó akció'
    case 'scheduled':
      return 'Beütemezett'
    case 'ended':
      return 'Lejárt akció'
    default:
      return ''
  }
}