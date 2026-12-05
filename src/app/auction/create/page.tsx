import { CreateAuctionWizard } from '@/components/auction/CreateAuctionWizard'

type Props = { searchParams: { draft?: string } }

export default function AuctionCreatePage({ searchParams }: Props) {
  return (
    <div>
      <h1 className="font-heading text-2xl font-bold mb-2">Új aukció</h1>
      <p className="text-sm text-muted mb-8">Ötlépcsős feltöltő – elkülönítve a Gulumen Shop webkosarától.</p>
      <CreateAuctionWizard draftId={searchParams.draft} />
    </div>
  )
}