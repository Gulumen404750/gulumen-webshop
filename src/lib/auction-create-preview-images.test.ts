import { describe, expect, it } from 'vitest'
import {
  auctionWizardImageDisplaySrc,
  listAuctionWizardReadyImages,
} from '@/lib/auction-create-preview-images'
import type { AuctionImageSlot } from '@/components/auction/AuctionImageUploader'

describe('auction-create-preview-images', () => {
  it('prefers blob localPreview over remote url', () => {
    expect(
      auctionWizardImageDisplaySrc({
        localPreview: 'blob:http://localhost/abc',
        url: '/uploads/missing.webp',
      })
    ).toBe('blob:http://localhost/abc')
  })

  it('falls back to url when no local preview', () => {
    expect(
      auctionWizardImageDisplaySrc({
        localPreview: '',
        url: '/uploads/a.webp',
      })
    ).toBe('/uploads/a.webp')
  })

  it('keeps slot order for cover', () => {
    const images = [
      { id: 'b', url: '/b', status: 'done' as const, progress: 100, localPreview: 'blob:b' },
      { id: 'a', url: '/a', status: 'done' as const, progress: 100, localPreview: 'blob:a' },
    ] satisfies AuctionImageSlot[]
    expect(listAuctionWizardReadyImages(images).map((s) => s.id)).toEqual(['b', 'a'])
  })
})