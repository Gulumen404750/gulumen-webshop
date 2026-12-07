import { AuctionEmailPreferences } from '@/components/auction/AuctionEmailPreferences'
import { AuctionNotificationsClient } from '@/components/auction/AuctionNotificationsClient'

export default function AuctionNotificationsPage() {
  return (
    <div className="px-4 py-8">
      <AuctionEmailPreferences />
      <AuctionNotificationsClient />
    </div>
  )
}