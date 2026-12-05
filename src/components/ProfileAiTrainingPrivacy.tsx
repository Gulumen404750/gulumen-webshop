'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'

type ConsentPayload = {
  status: string | null
  policyVersion: string
  collectionLive: boolean
  grantedAt: string | null
  declinedAt: string | null
  revokedAt: string | null
}

export function ProfileAiTrainingPrivacy() {
  const { t } = useLocale()
  const [data, setData] = useState<ConsentPayload | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/me/ai-training-consent', { credentials: 'include' })
    if (res.ok) setData(await res.json())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(decision: 'grant' | 'decline' | 'revoke') {
    setBusy(true)
    setMsg('')
    try {
      const res = await fetch('/api/me/ai-training-consent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg(t('profile.aiTraining.saved'))
        await load()
      } else {
        setMsg(j.error ?? t('common.saveError'))
      }
    } finally {
      setBusy(false)
    }
  }

  if (!data) return null

  const statusLabel =
    data.status === 'granted'
      ? t('profile.aiTraining.statusGranted')
      : data.status === 'declined'
        ? t('profile.aiTraining.statusDeclined')
        : data.status === 'revoked'
          ? t('profile.aiTraining.statusRevoked')
          : t('profile.aiTraining.statusPending')

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 sm:p-5 space-y-4 mb-6">
      <div>
        <h2 className="font-heading text-lg font-bold text-foreground">{t('profile.aiTraining.sectionTitle')}</h2>
        <p className="text-sm text-muted mt-1 leading-relaxed">{t('profile.aiTraining.sectionIntro')}</p>
      </div>
      <dl className="text-sm space-y-1">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t('profile.aiTraining.currentStatus')}</dt>
          <dd className="font-medium">{statusLabel}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t('profile.aiTraining.policyVersion')}</dt>
          <dd className="font-mono text-xs">{data.policyVersion}</dd>
        </div>
      </dl>
      {!data.collectionLive && (
        <p className="text-xs text-amber-800 dark:text-amber-200 rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/20 p-3">
          {t('profile.aiTraining.collectionPausedNotice')}
        </p>
      )}
      <ConsentActions
        status={data.status}
        busy={busy}
        onGrant={() => void submit('grant')}
        onDecline={() => void submit('decline')}
        onRevoke={() => void submit('revoke')}
        t={t}
      />
      <p className="text-xs text-muted">
        <Link href="/ai-tanitas" className="text-violet-600 underline">
          {t('aiTrainingConsent.fullPolicyLink')}
        </Link>
      </p>
      {msg && (
        <p className="text-sm text-muted" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}

function ConsentActions({
  status,
  busy,
  onGrant,
  onDecline,
  onRevoke,
  t,
}: {
  status: string | null
  busy: boolean
  onGrant: () => void
  onDecline: () => void
  onRevoke: () => void
  t: (key: string) => string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'granted' && (
        <button
          type="button"
          disabled={busy}
          onClick={onGrant}
          className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold disabled:opacity-50"
        >
          {t('profile.aiTraining.enableBtn')}
        </button>
      )}
      {status === 'granted' && (
        <button
          type="button"
          disabled={busy}
          onClick={onRevoke}
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm font-medium disabled:opacity-50"
        >
          {t('profile.aiTraining.revokeBtn')}
        </button>
      )}
      {status !== 'declined' && status !== 'revoked' && status !== null && status !== 'granted' && (
        <button type="button" disabled={busy} onClick={onDecline} className="px-4 py-2 rounded-lg border text-sm font-medium disabled:opacity-50">
          {t('profile.aiTraining.declineBtn')}
        </button>
      )}
    </div>
  )
}