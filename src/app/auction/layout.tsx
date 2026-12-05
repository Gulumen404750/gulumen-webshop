import { AuctionChannelNav } from '@/components/AuctionChannelNav'

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <AuctionChannelNav />
      {children}
    </div>
  )
}