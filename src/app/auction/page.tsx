import { Suspense } from 'react'
import { AuctionHomePage } from '@/components/auction/AuctionHomePage'

export const revalidate = 30

export default function AuctionBrowsePage() {
  return (
    <Suspense fallback={<div className="min-h-[40vh] animate-pulse rounded-3xl bg-[var(--border)]/30" />}>
      <AuctionHomePage />
    </Suspense>
  )
}