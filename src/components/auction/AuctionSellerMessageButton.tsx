'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'

export function AuctionSellerMessageButton({
  sellerProfileId,
  sellerUserId,
  viewerUserId,
  contextListingId,
  label,
  unavailableMessage,
  prominent = false,
}: {
  sellerProfileId: string
  sellerUserId: string
  viewerUserId: string | null
  contextListingId?: string
  label: string
  unavailableMessage: string
  prominent?: boolean
}) {
  const router = useRouter()
  const { isLoggedIn } = useAuth()
  const [busy, setBusy] = useState(false)

  if (viewerUserId && viewerUserId === sellerUserId) return null

  async function openChat() {
    if (!isLoggedIn) {
      router.push('/profil?login=1')
      return
    }
    setBusy(true)
    try {
      const { ensureAuctionMessagingKeysPublished } = await import('@/lib/auction-messaging-client')
      const { isAuctionMessagingAvailableClient } = await import('@/lib/auction-messaging-client')
      const avail = await isAuctionMessagingAvailableClient()
      if (!avail) {
        alert(unavailableMessage)
        return
      }
      try {
        await ensureAuctionMessagingKeysPublished()
      } catch {
        alert(unavailableMessage)
        return
      }
      const res = await fetch('/api/me/auction/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sellerProfileId,
          ...(contextListingId ? { contextListingId } : {}),
        }),
      })
      const data = await res.json()
      if (res.status === 503) {
        alert(unavailableMessage)
        return
      }
      if (!res.ok) {
        alert(data.error ?? unavailableMessage)
        return
      }
      router.push(`/auction/uzenetek?c=${data.conversation.id}`)
    } finally {
      setBusy(false)
    }
  }

  const className = prominent
    ? 'w-full sm:w-auto rounded-xl bg-violet-600 px-5 py-3 text-base font-semibold text-white hover:bg-violet-700 disabled:opacity-60'
    : 'rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-900 dark:text-violet-100'

  return (
    <button type="button" disabled={busy} onClick={() => void openChat()} className={className}>
      {label}
    </button>
  )
}