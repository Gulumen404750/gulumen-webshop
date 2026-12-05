import { getServerSession } from '@/lib/auth'
import { auctionExperienceOpenForUser } from '@/lib/auction-access'
import { AuctionComingSoonPage } from '@/components/auction/AuctionComingSoonPage'
import { AuctionOwnerPreviewBanner } from '@/components/auction/AuctionOwnerPreviewBanner'
import { AuctionBetaFeedbackWidget } from '@/components/auction/AuctionBetaFeedbackWidget'
import { isAuctionPublicEnabled } from '@/lib/feature-flags'
import { isAuctionPublicBetaEnabled } from '@/lib/auction-beta'

export async function AuctionPublicGate({ children }: { children: React.ReactNode }) {
  const session = await getServerSession()
  if (!auctionExperienceOpenForUser(session)) {
    return <AuctionComingSoonPage />
  }
  const beta = isAuctionPublicBetaEnabled()
  return (
    <>
      {!isAuctionPublicEnabled() && !beta && <AuctionOwnerPreviewBanner />}
      {children}
      {beta && <AuctionBetaFeedbackWidget />}
    </>
  )
}