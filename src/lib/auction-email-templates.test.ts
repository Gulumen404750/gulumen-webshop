import { describe, expect, it } from 'vitest'
import { buildAuctionOutbidEmail } from '@/lib/auction-email-templates'

describe('auction email templates', () => {
  it('outbid mail has title and link without proxy amounts', () => {
    const { html, text, subject } = buildAuctionOutbidEmail({
      listingTitle: 'Fekete hátizsák',
      listingId: 'lst1',
    })
    expect(subject).toContain('Fekete hátizsák')
    expect(text).toContain('/auction/lst1')
    expect(text).not.toMatch(/robot|proxy|plafon/i)
    expect(html).not.toMatch(/robot|proxy|plafon/i)
  })
})