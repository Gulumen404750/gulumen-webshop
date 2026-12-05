import { AuctionMobileTabBar } from '@/components/auction/AuctionMobileTabBar'

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[7.5rem] sm:pt-[5.5rem] md:pt-20 pb-20 md:pb-10">
        {children}
      </div>
      <AuctionMobileTabBar />
    </>
  )
}