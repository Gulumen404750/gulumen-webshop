import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ShopContent } from '@/components/ShopContent'
import { ProductListSkeleton } from '@/components/ProductListSkeleton'
import { getAllProductsAsync } from '@/lib/data'
import { pageMetadata } from '@/lib/page-metadata'

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata('/auction/outlet', 'channelNav.shopOutlet')
}

/** Fix áras outlet – az aukciós csatornán (shop /shop/outlet → redirect). */
export default async function AuctionOutletPage() {
  const allProducts = await getAllProductsAsync()
  const stockProducts = allProducts.filter((p) => p.type !== 'sourcing_deal')

  return (
    <Suspense fallback={<ProductListSkeleton />}>
      <ShopContent initialProducts={stockProducts} shopSegment="outlet" listBasePath="/auction/outlet" />
    </Suspense>
  )
}