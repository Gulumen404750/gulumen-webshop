'use client'

import { usePathname } from 'next/navigation'
import { getSalesChannelFromPathname } from '@/lib/sales-channel'
import { Footer } from '@/components/Footer'
import { AuctionFooter } from '@/components/auction/AuctionFooter'

export function ChannelFooter() {
  const pathname = usePathname()
  if (getSalesChannelFromPathname(pathname) === 'auction') return <AuctionFooter />
  return <Footer />
}