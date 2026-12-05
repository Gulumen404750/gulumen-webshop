'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'

export function AuctionBetaActionNotice() {
  const { t } = useLocale()
  const [show, setShow] = useState(false)
  useEffect(() => {
    fetch('/api/auction/public-config')
      .then((r) => r.json())
      .then((d: { betaMode?: boolean }) => setShow(Boolean(d.betaMode)))
      .catch(() => setShow(false))
  }, [])
  if (!show) return null
  return (
    <p className="rounded-lg border border-violet-500/25 bg-violet-500/5 px-3 py-2 text-xs text-muted mb-4" role="note">
      {t('auction.beta.actionNotice')}
    </p>
  )
}