'use client'

import { usePathname } from 'next/navigation'
import { getSalesChannelFromPathname } from '@/lib/sales-channel'
import { MobileCartStickyBanner } from '@/components/MobileCartStickyBanner'

export function ShopOnlyCartBanner() {
  const pathname = usePathname()
  if (getSalesChannelFromPathname(pathname) === 'auction') return null
  return <MobileCartStickyBanner />
}