import { AuctionPublicGate } from '@/components/auction/AuctionPublicGate'
import { AuctionChannelChrome } from '@/lib/auction-channel-layout'
import { AuctionTermsProvider } from '@/context/AuctionTermsContext'

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuctionChannelChrome>
      <AuctionTermsProvider>
        <AuctionPublicGate>{children}</AuctionPublicGate>
      </AuctionTermsProvider>
    </AuctionChannelChrome>
  )
}