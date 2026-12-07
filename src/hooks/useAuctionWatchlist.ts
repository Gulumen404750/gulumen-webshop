'use client'

import useSWR from 'swr'

type WatchlistPayload = {
  listingIds?: string[]
  items?: unknown[]
}

async function fetchWatchlist(): Promise<WatchlistPayload> {
  const res = await fetch('/api/me/auction/watchlist', { credentials: 'include', cache: 'no-store' })
  if (res.status === 401) return { listingIds: [], items: [] }
  if (!res.ok) return { listingIds: [], items: [] }
  return (await res.json()) as WatchlistPayload
}

export function useAuctionWatchlist(enabled = true) {
  const { data, error, isLoading, mutate } = useSWR(
    enabled ? '/api/me/auction/watchlist' : null,
    fetchWatchlist,
    { revalidateOnFocus: true }
  )
  const count = data?.listingIds?.length ?? data?.items?.length ?? 0
  return { count, isLoading, error, mutate }
}