'use client'

import useSWR from 'swr'

const EMPTY_BLOCKED = new Set<string>()

async function fetchBlocked(productIds: string[]): Promise<Set<string>> {
  if (productIds.length === 0) return new Set()
  const res = await fetch('/api/shop/auction-blocked-products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productIds }),
  })
  if (!res.ok) return new Set()
  const data = (await res.json()) as { blockedProductIds?: string[] }
  return new Set(data.blockedProductIds ?? [])
}

export function useAuctionBlockedShopProducts(productIds: string[], enabled = true) {
  const key =
    enabled && productIds.length > 0
      ? `auction-blocked:${[...new Set(productIds)].sort().join(',')}`
      : null
  const { data, isLoading } = useSWR(key, () => fetchBlocked(productIds), {
    revalidateOnFocus: false,
  })
  return { blocked: data ?? new Set<string>(), isLoading: Boolean(key) && isLoading }
}