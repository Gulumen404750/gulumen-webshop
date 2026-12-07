'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'

export function AuctionSellerMessageButton({
  sellerProfileId,
  sellerUserId,
  viewerUserId,
}: {
  sellerProfileId: string
  sellerUserId: string
  viewerUserId: string | null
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
      try {
        await ensureAuctionMessagingKeysPublished()
      } catch {
        alert('Az üzenetküldés hamarosan elérhető – a titkosítás még nincs élesítve ezen a környezeten.')
        return
      }
      const res = await fetch('/api/me/auction/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sellerProfileId }),
      })
      const data = await res.json()
      if (res.status === 503) {
        alert('Az üzenetküldés hamarosan elérhető – a titkosítás még nincs élesítve.')
        return
      }
      if (!res.ok) {
        alert(data.error ?? 'Nem sikerült megnyitni a beszélgetést.')
        return
      }
      router.push(`/auction/uzenetek?c=${data.conversation.id}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void openChat()}
      className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-900 dark:text-violet-100"
    >
      Üzenet az eladónak
    </button>
  )
}