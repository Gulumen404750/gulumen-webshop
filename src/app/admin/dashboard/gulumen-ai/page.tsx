'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Stats = {
  total: number
  success: number
  failed: number
  estimatedCostUsd: number
  avgLatencyMs: number
  byFeature: { feature: string; count: number }[]
}

export default function GulumenAiAdminPage() {
  const [loading, setLoading] = useState(true)
  const [configured, setConfigured] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)
  const [stats24h, setStats24h] = useState<Stats | null>(null)
  const [config, setConfig] = useState<{
    visionModel: string
    auctionVisionDailyLimitPerUser: number
  } | null>(null)
  const [limitDraft, setLimitDraft] = useState('30')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/gulumen-ai')
      const data = await res.json()
      if (res.ok) {
        setConfigured(Boolean(data.configured))
        setStats(data.stats)
        setStats24h(data.stats24h)
        setConfig(data.config)
        setLimitDraft(String(data.config?.auctionVisionDailyLimitPerUser ?? 30))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function saveLimit() {
    setMsg('')
    const res = await fetch('/api/admin/gulumen-ai', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auctionVisionDailyLimitPerUser: Number(limitDraft) }),
    })
    const data = await res.json()
    if (res.ok) {
      setMsg('Mentve.')
      void load()
    } else {
      setMsg(data.error ?? 'save_failed')
    }
  }

  if (loading && !stats) return <p className="text-muted">Betöltés…</p>

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-heading font-bold">GULUMEN AI – központi infrastruktúra</h1>
        <p className="text-sm text-muted mt-1">
          Webshop chat, fordítás és aukciós képfelismerés ugyanazon <code className="text-xs">OPENAI_API_KEY</code>{' '}
          (Railway) alatt. Opcionális saját vision: <code className="text-xs">AUCTION_VISION_API_URL</code>.
        </p>
        <Link
          href="/admin/dashboard/gulumen-ai/training"
          className="inline-flex mt-3 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white"
        >
          AI tanítása
        </Link>
        <p className={`text-sm mt-2 ${configured ? 'text-green-700 dark:text-green-400' : 'text-amber-700'}`}>
          {configured ? 'AI konfigurálva – éles használatra kész.' : 'Nincs OPENAI / Gulumen vision kulcs – AI funkciók manuális módba esnek.'}
        </p>
      </div>

      {config && (
        <section className="rounded-xl border border-[var(--border)] p-4 space-y-3">
          <h2 className="font-semibold">Aukció képfelismerés limit</h2>
          <p className="text-sm text-muted">Felhasználónkénti napi sikeres vision kérés (visszaélés ellen).</p>
          <div className="flex flex-wrap gap-2 items-center">
            <input
              className="w-24 rounded-lg border px-2 py-1.5 text-sm bg-background"
              type="number"
              min={1}
              max={500}
              value={limitDraft}
              onChange={(e) => setLimitDraft(e.target.value)}
            />
            <button
              type="button"
              onClick={saveLimit}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm text-white font-semibold"
            >
              Mentés
            </button>
            {msg && <span className="text-sm text-muted">{msg}</span>}
          </div>
          <p className="text-xs text-muted">Vision modell: {config.visionModel}</p>
        </section>
      )}

      {stats && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Összes kérés" value={stats.total} />
          <Stat label="Sikeres" value={stats.success} />
          <Stat label="Sikertelen" value={stats.failed} />
          <Stat label="Becsült költség (USD)" value={stats.estimatedCostUsd.toFixed(4)} />
          <Stat label="Átlag válaszidő (ms)" value={Math.round(stats.avgLatencyMs)} />
          <Stat label="24h kérés" value={stats24h?.total ?? 0} />
        </section>
      )}

      {stats?.byFeature && stats.byFeature.length > 0 && (
        <section className="rounded-xl border border-[var(--border)] p-4">
          <h2 className="font-semibold mb-3">Funkciónként</h2>
          <ul className="text-sm space-y-1">
            {stats.byFeature.map((f) => (
              <li key={f.feature} className="flex justify-between">
                <span>{f.feature}</span>
                <span className="tabular-nums font-medium">{f.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  )
}