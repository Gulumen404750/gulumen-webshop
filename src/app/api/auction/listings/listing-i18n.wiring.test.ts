import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction listing publish i18n wiring', () => {
  const route = readFileSync(join(process.cwd(), 'src/app/api/auction/listings/route.ts'), 'utf-8')
  const detail = readFileSync(join(process.cwd(), 'src/app/auction/[id]/page.tsx'), 'utf-8')

  it('schedules translation in background on publish', () => {
    expect(route).toContain('scheduleAuctionListingTranslations')
    expect(route).not.toContain('await ensureAuctionListingTranslations')
    expect(route).toContain("status: 'scheduled'")
  })

  it('detail page localizes title and description', () => {
    expect(detail).toContain('getLocalizedAuctionListingFields')
    expect(detail).toContain('AuctionListingTranslationBanner')
    expect(detail).toContain("searchParams.view === 'original'")
  })
})