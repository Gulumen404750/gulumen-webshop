import { NextResponse } from 'next/server'
import { getAuctionBrands, getAuctionTaxonomyTree } from '@/lib/auction-taxonomy-service'
import { isValidLocale, DEFAULT_LOCALE } from '@/i18n/locales'
import {
  AUCTION_COLORS,
  AUCTION_MATERIALS,
  AUCTION_CONDITIONS,
} from '@/lib/auction-listing-taxonomy'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const localeParam = url.searchParams.get('locale') ?? DEFAULT_LOCALE
  const locale = isValidLocale(localeParam) ? localeParam : DEFAULT_LOCALE
  const brandsQuery = url.searchParams.get('brandsQ') ?? undefined

  const [tree, brands] = await Promise.all([getAuctionTaxonomyTree(locale), getAuctionBrands(brandsQuery)])

  return NextResponse.json({
    tree,
    brands,
    colors: AUCTION_COLORS,
    materials: AUCTION_MATERIALS,
    conditions: AUCTION_CONDITIONS,
  })
}