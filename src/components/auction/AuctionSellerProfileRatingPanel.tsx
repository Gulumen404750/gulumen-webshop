'use client'

import { useRouter } from 'next/navigation'
import { AuctionOrderRatingSection } from '@/components/auction/AuctionOrderRatingSection'

type EligibleOrder = {
  id: string
  status: string
  buyerUserId: string
  buyerConfirmedReceiptAt: string | null
  sellerRating: { id: string } | null
  listing: { id: string; sellerProfileId: string; seller: { userId: string } }
  listingTitle: string
}

export function AuctionSellerProfileRatingPanel({
  orders,
  viewerUserId,
  orderLabelPrefix,
}: {
  orders: EligibleOrder[]
  viewerUserId: string
  orderLabelPrefix: string
}) {
  const router = useRouter()
  if (orders.length === 0) return null

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <div key={order.id} className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-4">
          <p className="text-xs text-muted mb-2">
            {orderLabelPrefix}: {order.listingTitle}
          </p>
          <AuctionOrderRatingSection
            order={order}
            viewerUserId={viewerUserId}
            onUpdated={() => router.refresh()}
          />
        </div>
      ))}
    </div>
  )
}