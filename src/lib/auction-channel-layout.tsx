import { getServerSession } from '@/lib/auth'
import { auctionExperienceOpenForUser } from '@/lib/auction-access'
import { AuctionMobileTabBar } from '@/components/auction/AuctionMobileTabBar'
import { AuctionMainShell } from '@/components/auction/AuctionMainShell'

export async function AuctionChannelChrome({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession()
  const showMobileTab = auctionExperienceOpenForUser(session)

  return (
    <>
      <AuctionMainShell>{children}</AuctionMainShell>
      {showMobileTab && <AuctionMobileTabBar />}
    </>
  )
}