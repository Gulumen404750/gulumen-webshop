'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { AuctionDirectMessagesClient } from '@/components/auction/AuctionDirectMessagesClient'

export default function AuctionMessagesPage() {
  const { isLoggedIn, authChecked } = useAuth()
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!authChecked) return
    if (!isLoggedIn) {
      router.replace('/profil?login=1')
      return
    }
    fetch('/api/me/profile')
      .then((r) => r.json())
      .then((d) => setUserId(d.user?.id ?? null))
  }, [authChecked, isLoggedIn, router])

  return (
    <div className="max-w-3xl space-y-4 pb-12">
      <h1 className="font-heading text-2xl font-bold">Privát üzenetek</h1>
      <p className="text-sm text-muted">
        Végpontok közötti titkosítás – a szerver csak titkosított csomagot tárol.
      </p>
      {userId ? <AuctionDirectMessagesClient myUserId={userId} /> : <p className="text-sm text-muted">Betöltés…</p>}
    </div>
  )
}