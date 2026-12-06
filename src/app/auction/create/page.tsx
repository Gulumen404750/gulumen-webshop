import { Suspense } from 'react'
import { CreateAuctionWizard } from '@/components/auction/CreateAuctionWizard'

export default function AuctionCreatePage() {
  return (
    <div>
      <h1 className="font-heading text-2xl font-bold mb-2">Új aukció</h1>
      <p className="text-sm text-muted mb-8">Ötlépcsős feltöltő – elkülönítve a Gulumen Shop webkosarától.</p>
      <Suspense fallback={<p className="text-sm text-muted">Betöltés…</p>}>
        <CreateAuctionWizard />
      </Suspense>
    </div>
  )
}