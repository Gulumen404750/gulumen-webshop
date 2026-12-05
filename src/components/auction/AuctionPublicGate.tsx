import { getServerSession } from '@/lib/auth'
import { auctionExperienceOpenForUser } from '@/lib/auction-access'
import { AuctionComingSoonPage } from '@/components/auction/AuctionComingSoonPage'
import { AuctionOwnerPreviewBanner } from '@/components/auction/AuctionOwnerPreviewBanner'
import { isAuctionPublicEnabled } from '@/lib/feature-flags'

export async function AuctionPublicGate({ children }: { children: React.ReactNode }) {
  const session = await getServerSession()
  if (!auctionExperienceOpenForUser(session)) {
    return <AuctionComingSoonPage />
  }
  return (
    <>
      {!isAuctionPublicEnabled() && <AuctionOwnerPreviewBanner />}
      {children}
    </>
  )
}