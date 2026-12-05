'use client'

import { useCallback, useEffect, useState } from 'react'
import type { AuctionBetaStats } from '@/lib/auction-beta-reset'

type FeedbackRow = {
  id: string
  kind: string
  message: string
  status: string
  createdAt: string
  email: string | null
  screenshotUrl: string | null
}

export default function AuctionBetaAdminPage() {
  const [stats, setStats] = useState<AuctionBetaStats | null>(null)
  const [feedback, setFeedback] = useState<FeedbackRow[]>([])
  const [loading, setLoading] = useState(true)
  const [resetPhrase, setResetPhrase] = useState('')
  const [backupAck, setBackupAck] = useState(false)
  const [resetMsg, setResetMsg] = useState('')
  const [visionStats, setVisionStats] = useState<{ total: number; estimatedCostUsd: number } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [betaRes, visionRes] = await Promise.all([
        fetch('/api/admin/auction-beta'),
        fetch('/api/admin/auction-ai-vision'),
      ])
      const data = await betaRes.json()
      if (betaRes.ok) {
        setStats(data.stats)
        setFeedback(data.feedback ?? [])
      }
      const visionData = await visionRes.json()
      if (visionRes.ok) setVisionStats(visionData.stats ?? null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function runReset() {
    setResetMsg('')
    const res = await fetch('/api/admin/auction-beta/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmPhrase: resetPhrase, backupAcknowledged: backupAck }),
    })
    const data = await res.json()
    if (res.ok) {
      setResetMsg(`Tesztadatok törölve: ${JSON.stringify(data.counts)}`)
      setResetPhrase('')
      setBackupAck(false)
      void load()
    } else {
      setResetMsg(data.message ?? data.error ?? 'reset_failed')
    }
  }

  if (loading && !stats) return <p className="text-muted">Betöltés…</p>

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-heading font-bold">BÉTA kezelés – Gulumen Auction</h1>
        <p className="text-sm text-muted mt-1">
          Csak aukciós tesztadatok. A webshop termékek, rendelések és felhasználói fiókok érintetlenek maradnak.
        </p>
      </div>

      {visionStats && (
        <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <StatCard label="AI képfelismerés (összes)" value={visionStats.total} />
          <StatCard
            label="Becsült vision költség (USD)"
            value={visionStats.estimatedCostUsd.toFixed(4)}
          />
        </section>
      )}

      {stats && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Tesztelők (aktív)" value={stats.testersRegistered} />
          <StatCard label="Teszt hirdetések" value={stats.betaListings} />
          <StatCard label="Teszt licitek" value={stats.betaBids} />
          <StatCard label="Teszt rendelések" value={stats.betaOrders} />
          <StatCard label="Szimulált fizetések" value={stats.betaOrdersPaid} />
          <StatCard label="Nyitott visszajelzés" value={stats.feedbackOpen} />
          <StatCard label="Összes visszajelzés" value={stats.feedbackTotal} />
        </section>
      )}

      <section>
        <h2 className="font-semibold mb-3">Hibajelentések / vélemények</h2>
        <ul className="space-y-3 text-sm">
          {feedback.length === 0 && <li className="text-muted">Még nincs bejelentés.</li>}
          {feedback.map((f) => (
            <li key={f.id} className="rounded-lg border border-[var(--border)] p-3">
              <FeedbackItem f={f} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 space-y-3">
        <h2 className="font-semibold text-red-800 dark:text-red-200">Tesztadat visszaállítás</h2>
        <p className="text-xs text-muted">
          Kötelező: Postgres biztonsági mentés elvégzése. Megerősítő jelmondat: Railway{' '}
          <code className="text-xs">AUCTION_BETA_RESET_CONFIRM_PHRASE</code>.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={backupAck} onChange={(e) => setBackupAck(e.target.checked)} />
          Megerősítem, hogy biztonsági mentés készült.
        </label>
        <input
          type="password"
          className="w-full max-w-md rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          placeholder="Megerősítő jelmondat"
          value={resetPhrase}
          onChange={(e) => setResetPhrase(e.target.value)}
        />
        <button
          type="button"
          disabled={!backupAck || resetPhrase.length < 4}
          onClick={() => void runReset()}
          className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium disabled:opacity-40"
        >
          Tesztadat törlése (aukció only)
        </button>
        {resetMsg && <p className="text-sm">{resetMsg}</p>}
      </section>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  )
}

function FeedbackItem({ f }: { f: FeedbackRow }) {
  return (
    <>
      <div className="flex flex-wrap gap-2 text-xs text-muted mb-1">
        <span className="uppercase font-medium">{f.kind}</span>
        <span>{new Date(f.createdAt).toLocaleString('hu-HU')}</span>
        {f.email && <span>{f.email}</span>}
      </div>
      <p className="whitespace-pre-wrap">{f.message}</p>
      {f.screenshotUrl && (
        <p className="mt-2">
          <a
            href={f.screenshotUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-violet-600 hover:underline"
          >
            Képernyőkép megnyitása
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={f.screenshotUrl}
            alt=""
            className="mt-2 max-h-40 rounded-lg border border-[var(--border)] object-contain bg-[var(--border)]"
          />
        </p>
      )}
    </>
  )
}