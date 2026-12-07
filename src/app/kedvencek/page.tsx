import { Suspense } from 'react'
import { WishlistPageContent } from './WishlistPageContent'

export default function WishlistPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-8 text-muted">…</div>}>
      <WishlistPageContent />
    </Suspense>
  )
}