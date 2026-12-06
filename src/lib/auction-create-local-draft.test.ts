import { describe, expect, it } from 'vitest'
import {
  buildAuctionCreateDraftSnapshot,
  hydrateAuctionImageSlots,
  readAuctionCreateWizardStep,
} from '@/lib/auction-create-local-draft'

describe('auction-create-local-draft', () => {
  it('hydrates done slots with url preview in order', () => {
    const slots = hydrateAuctionImageSlots([
      { id: 'a', url: '/uploads/cover.webp' },
      { id: 'b', url: '/uploads/2.webp' },
    ])
    expect(slots).toHaveLength(2)
    expect(slots[0]!.localPreview).toBe('/uploads/cover.webp')
    expect(slots[1]!.url).toBe('/uploads/2.webp')
  })

  it('drops blob-only legacy rows', () => {
    expect(hydrateAuctionImageSlots([{ localPreview: 'blob:http://x', id: 'x' }])).toEqual([])
  })

  it('persists wizard step in snapshot', () => {
    const snap = buildAuctionCreateDraftSnapshot(
      { title: 'Teszt', images: [{ id: '1', url: '/uploads/a.webp', localPreview: 'blob:', status: 'done', progress: 100 }] },
      2
    )
    expect(snap.wizardStep).toBe(2)
    expect(readAuctionCreateWizardStep(snap)).toBe(2)
    expect((snap.images as { localPreview: string }[])[0]!.localPreview).toBe('/uploads/a.webp')
  })
})