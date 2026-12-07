'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { AuctionDirectMessagesClient } from '@/components/auction/AuctionDirectMessagesClient'
import { useLocale } from '@/context/LocaleContext'

export default function AuctionMessagesPage() {
  const { t } = useLocale()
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
      <h1 className="font-heading text-2xl font-bold">{t('auction.messages.pageTitle')}</h1>
      <p className="text-sm text-muted">{t('auction.messages.pageLead')}</p>
      {userId ? (
        <AuctionDirectMessagesClient myUserId={userId} />
      ) : (
        <p className="text-sm text-muted">{t('auction.messages.loading')}</p>
      )}
    </div>
  )
}