import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction listing live API wiring', () => {
  it('exposes no-store live route and client poller', () => {
    const route = readFileSync(
      join(process.cwd(), 'src/app/api/auction/listings/[id]/live/route.ts'),
      'utf8'
    )
    expect(route).toContain('getAuctionListingLive')
    expect(route).toContain('no-store')

    const client = readFileSync(
      join(process.cwd(), 'src/components/auction/AuctionListingLiveProvider.tsx'),
      'utf8'
    )
    expect(client).toContain('/live')
    expect(client).toContain('visibilitychange')
    expect(client).toContain('online')
  })

  it('proxy field allows draft without live overwrite', () => {
    const panel = readFileSync(join(process.cwd(), 'src/components/AuctionBidPanel.tsx'), 'utf8')
    expect(panel).toContain('proxyDraftActiveRef')
    expect(panel).toContain('stepAuctionBidAmount')
    expect(panel).toContain("type={numeric ? 'number' : 'text'}")
    expect(panel).not.toContain('router.refresh')
  })
})