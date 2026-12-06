import type { AuctionImageSlot } from '@/components/auction/AuctionImageUploader'

/** Ugyanaz a forrás, mint az AuctionImageUploader előnézete – blob marad, amíg él a munkamenet. */
export function auctionWizardImageDisplaySrc(
  slot: Pick<AuctionImageSlot, 'localPreview' | 'url'>
): string {
  const local = slot.localPreview?.trim()
  if (local) return local
  return slot.url?.trim() ?? ''
}

export function listAuctionWizardReadyImages(images: AuctionImageSlot[]): AuctionImageSlot[] {
  return images.filter((s) => s.status === 'done' && Boolean(s.url))
}