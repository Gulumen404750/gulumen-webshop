import { NextResponse } from 'next/server'
import { getFreeShippingRulesFromDb } from '@/lib/shipping/free-shipping-settings-db'
import { buildMarketplaceShippingCatalog } from '@/lib/shipping/marketplace-shipping-catalog'
import { mergeFreeShippingRules } from '@/lib/shipping/free-shipping-settings'

export const dynamic = 'force-dynamic'

/** Piactér feltöltő: elérhető / inaktív futár módok és díjak (HU). */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const country = (url.searchParams.get('country') ?? 'HU').toUpperCase()
  const rules = mergeFreeShippingRules(await getFreeShippingRulesFromDb())
  const catalog = buildMarketplaceShippingCatalog({ rules, countryCode: country })
  return NextResponse.json(catalog)
}