'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'

type Prefs = {
  emailVerified: boolean
  outbid: boolean
  endingFavorite: boolean
}

export function AuctionEmailPreferences() {
  const { t } = useLocale()
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void fetch('/api/me/auction/email-preferences')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPrefs(d as Prefs))
  }, [])

  async function toggle(field: 'outbid' | 'endingFavorite', next: boolean) {
    if (!prefs) return
    setBusy(true)
    try {
      const res = await fetch('/api/me/auction/email-preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: next }),
      })
      if (res.ok) {
        const d = (await res.json()) as Prefs
        setPrefs(d)
      }
    } finally {
      setBusy(false)
    }
  }

  if (!prefs) return null

  return (
    <section className="rounded-2xl border border-violet-500/25 bg-violet-500/5 p-4 space-y-3 mb-6">
      <h2 className="font-semibold text-base">{t('auction.emailPrefs.title')}</h2>
      <p className="text-sm text-muted">{t('auction.emailPrefs.lead')}</p>
      {!prefs.emailVerified && (
        <p className="text-sm text-amber-800 dark:text-amber-200">
          {t('auction.emailPrefs.notVerified')}
        </p>
      )}
      <label className="flex items-start gap-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          className="mt-1"
          disabled={busy || !prefs.emailVerified}
          checked={prefs.outbid}
          onChange={(e) => void toggle('outbid', e.target.checked)}
        />
        <span>
          <span className="font-medium block">{t('auction.emailPrefs.outbidLabel')}</span>
          <span className="text-muted text-xs">{t('auction.emailPrefs.outbidHint')}</span>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          className="mt-1"
          disabled={busy || !prefs.emailVerified}
          checked={prefs.endingFavorite}
          onChange={(e) => void toggle('endingFavorite', e.target.checked)}
        />
        <span>
          <span className="font-medium block">{t('auction.emailPrefs.endingFavoriteLabel')}</span>
          <span className="text-muted text-xs">{t('auction.emailPrefs.endingFavoriteHint')}</span>
        </span>
      </label>
    </section>
  )
}