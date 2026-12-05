'use client'

import { usePathname } from 'next/navigation'
import { getSalesChannelFromPathname } from '@/lib/sales-channel'
import { Header as ShopHeader } from '@/components/Header'
import { AuctionHeader } from '@/components/auction/AuctionHeader'

export function ChannelHeader() {
  const pathname = usePathname()
  const channel = getSalesChannelFromPathname(pathname)
  if (channel === 'auction') return <AuctionHeader />
  return <ShopHeader />
}