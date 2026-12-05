import { AuctionPublicGate } from '@/components/auction/AuctionPublicGate'
import { AuctionChannelChrome } from '@/lib/auction-channel-layout'

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuctionChannelChrome>
      <AuctionPublicGate>{children}</AuctionPublicGate>
    </AuctionChannelChrome>
  )
}