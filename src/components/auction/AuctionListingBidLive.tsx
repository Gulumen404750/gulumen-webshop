'use client'

import { useCallback, useEffect, useState } from 'react'
import type { AuctionListingLivePayload } from '@/lib/auction-listing-live'
import { AuctionBidPanel } from '@/components/AuctionBidPanel'

const POLL_MS = 2000

type Props = {
  listingId: string
  initialLive: AuctionListingLivePayload
  isOwnListing: boolean
  viewerUserId: string | null
}

export function AuctionListingBidLive({
  listingId,
  initialLive,
  isOwnListing,
  viewerUserId,
}: Props) {
  const [live, setLive] = useState(initialLive)
  const [connected, setConnected] = useState(true)

  const fetchLive = useCallback(async () => {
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
    void fetchLive()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fetchLive()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void fetchLive()
    }
    const onOnline = () => void fetchLive()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [fetchLive])

  return (
    <>
      {!connected && (
        <p className="text-sm text-amber-700 dark:text-amber-400" role="status">
          A kapcsolat átmenetileg megszakadt – újrapróbáljuk az állapot lekérését.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Stat label="Kikiáltási / aktuális ár" value={`${live.displayPriceHuf.toLocaleString('hu-HU')} Ft`} />
        <Stat
          label="Következő licit minimum"
          value={`${live.minimumNextBidHuf.toLocaleString('hu-HU')} Ft`}
        />
        <Stat label="Licitlépcső" value={live.bidIncrementLabel} />
        <Stat label="Lejár" value={new Date(live.endsAt).toLocaleString('hu-HU')} />
        <Stat label="Licitok" value={String(live.bidCount)} />
      </dl>
      <AuctionBidPanel
        listingId={listingId}
        live={live}
        isOwnListing={isOwnListing}
        viewerUserId={viewerUserId}
        onAfterMutation={fetchLive}
      />
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </>
  )
}