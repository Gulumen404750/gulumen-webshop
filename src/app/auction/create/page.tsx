import { CreateAuctionForm } from '@/components/CreateAuctionForm'

export default function AuctionCreatePage() {
  return (
    <div className="max-w-lg">
      <h1 className="font-heading text-2xl font-bold mb-4">Új aukció</h1>
      <p className="text-sm text-muted mb-6">
        Ez a folyamat külön a fix áras termékektől. Webshop kosárba nem kerül.
      </p>
      <CreateAuctionForm />
    </div>
  )
}