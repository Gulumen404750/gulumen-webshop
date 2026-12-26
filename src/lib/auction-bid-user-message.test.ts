import { describe, expect, it } from 'vitest'
import { auctionBidErrorBody, auctionBidUserMessage } from '@/lib/auction-bid-user-message'

describe('auction-bid-user-message', () => {
  it('maps engine codes to Hungarian', () => {
    expect(auctionBidUserMessage({ code: 'self_bid_forbidden' })).toContain('Saját')
    expect(auctionBidUserMessage({ code: 'bid_too_low' })).toContain('minimum')
  })

  it('prefers server message', () => {
    expect(auctionBidUserMessage({ code: 'x', message: 'Egyedi szöveg' })).not.toBe('Egyedi szöveg')
  })

  it('falls back from error field', () => {
    expect(auctionBidUserMessage({ error: 'unauthorized' })).toContain('Jelentkezz be')
  })

  it('bid_failed when empty', () => {
    expect(auctionBidUserMessage({})).not.toBe('bid_failed')
  })

  it('auctionBidErrorBody includes code', () => {
    const b = auctionBidErrorBody('auction_not_public')
    expect(b.code).toBe('auction_not_public')
    expect(b.message).toMatch(/licitet/)
  })
})