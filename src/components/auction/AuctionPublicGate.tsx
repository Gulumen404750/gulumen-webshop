import { auctionPublicOpen } from '@/lib/feature-flags'
import { AuctionComingSoonPage } from '@/components/auction/AuctionComingSoonPage'

export function AuctionPublicGate({ children }: { children: React.ReactNode }) {
  if (auctionPublicOpen()) return <>{children}</>
  return <AuctionComingSoonPage />
}