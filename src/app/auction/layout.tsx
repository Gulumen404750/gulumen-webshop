import { getServerSession } from '@/lib/auth'
import { auctionExperienceOpenForUser } from '@/lib/auction-access'
import { AuctionMobileTabBar } from '@/components/auction/AuctionMobileTabBar'
import { AuctionPublicGate } from '@/components/auction/AuctionPublicGate'

export default async function AuctionLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession()
  const showAuctionChrome = auctionExperienceOpenForUser(session)
  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[var(--site-header-height)] pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-10">
        <AuctionPublicGate>{children}</AuctionPublicGate>
      </div>
      {showAuctionChrome && <AuctionMobileTabBar />}
    </>
  )
}