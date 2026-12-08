'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { AuctionListingLivePayload } from '@/lib/auction-listing-live'

const POLL_MS = 2000

type LiveContextValue = {
  live: AuctionListingLivePayload
  connected: boolean
  refresh: () => Promise<void>
}

const AuctionListingLiveContext = createContext<LiveContextValue | null>(null)

export function AuctionListingLiveProvider({
  listingId,
  initialLive,
  children,
}: {
  listingId: string
  initialLive: AuctionListingLivePayload
  children: React.ReactNode
}) {
  const [live, setLive] = useState(initialLive)
  const [connected, setConnected] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/auction/listings/${listingId}/live`, {
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!res.ok) throw new Error('live_fetch_failed')
      const data = (await res.json()) as AuctionListingLivePayload
      setLive(data)
      setConnected(true)
    } catch {
      setConnected(false)
    }
  }, [listingId])

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onOnline = () => void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [refresh])

  return (
    <AuctionListingLiveContext.Provider value={{ live, connected, refresh }}>
      {children}
    </AuctionListingLiveContext.Provider>
  )
}

export function useAuctionListingLive(): LiveContextValue {
  const ctx = useContext(AuctionListingLiveContext)
  if (!ctx) throw new Error('AuctionListingLiveProvider missing')
  return ctx
}
