import { describe, expect, it, vi, beforeEach } from 'vitest'
import { blockAuctionActionWithoutTerms } from '@/lib/auction-api-guard'

vi.mock('@/lib/auction-terms', () => ({
  userHasAcceptedAuctionTerms: vi.fn(),
}))

import { userHasAcceptedAuctionTerms } from '@/lib/auction-terms'

describe('blockAuctionActionWithoutTerms', () => {
  beforeEach(() => {
    vi.mocked(userHasAcceptedAuctionTerms).mockReset()
  })

  it('returns null when accepted', async () => {
    vi.mocked(userHasAcceptedAuctionTerms).mockResolvedValue(true)
    const block = await blockAuctionActionWithoutTerms('user-1')
    expect(block).toBeNull()
  })

  it('returns 403 when not accepted', async () => {
    vi.mocked(userHasAcceptedAuctionTerms).mockResolvedValue(false)
    const block = await blockAuctionActionWithoutTerms('user-1')
    expect(block?.status).toBe(403)
    const body = await block!.json()
    expect(body.code).toBe('auction_terms_required')
  })
})