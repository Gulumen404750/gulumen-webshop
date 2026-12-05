'use client'

import { usePathname } from 'next/navigation'
import { getSalesChannelFromPathname } from '@/lib/sales-channel'
import { AIAssistant } from '@/components/AIAssistant'

export function ShopOnlyAi() {
  const pathname = usePathname()
  if (getSalesChannelFromPathname(pathname) === 'auction') return null
  return <AIAssistant />
}