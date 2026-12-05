'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Metrics = {
  knowledge: {
    approved: number
    pendingReview: number
    chunks: number
    documents: number
  }
  api: {
    stats: { total: number; success: number; failed: number; estimatedCostUsd: number; avgLatencyMs: number }
    stats24h: { total: number }
    stats7d: { total: number }
  }
  catalog: { lastSyncedAt: string | null; productCount: number }
  benchmark: {
    ranAt: string
    passed: number
    failed: number
    total: number
    fieldAccuracy: Record<string, { correct: number; total: number }>
  } | null
  benchmarkNote?: string
}

export default function GulumenAiMetricsPage() {
  const [m, setM] = useState<Metrics | null>(null)
  const [benchMsg, setBenchMsg] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/gulumen-ai/metrics')
    if (res.ok) setM(await res.json())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function runBenchmark() {
    setBenchMsg('')
    const res = await fetch('/api/admin/gulumen-ai/benchmark', { method: 'POST' })
    const data = await res.json()
    setBenchMsg(res.ok ? `Benchmark: ${data.summary?.passed}/${data.summary?.total} OK` : 'Hiba')
    void load()
  }

  async function syncCatalog() {
    await fetch('/api/admin/gulumen-ai/catalog-sync', { method: 'POST' })
    void load()
  }

  async function exportBackup() {
    const res = await fetch('/api/admin/gulumen-ai/export')
    const data = await res.json()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gulumen-ai-knowledge-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!m) return <p className="text-muted">Betöltés…</p>

  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/dashboard/gulumen-ai" className="text-sm text-violet-600 hover:underline">
        ← Gulumen AI
      </Link>
      <h1 className="text-2xl font-heading font-bold">AI teljesítmény és fejlődés</h1>
      <p className="text-sm text-muted">{m.benchmarkNote}</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Jóváhagyott tudás" value={m.knowledge.approved} />
        <Stat label="Moderálásra vár" value={m.knowledge.pendingReview} />
        <Stat label="RAG darabok" value={m.knowledge.chunks} />
        <Stat label="Feltöltött dokumentum" value={m.knowledge.documents} />
        <Stat label="API kérés (összes)" value={m.api.stats.total} />
        <Stat label="API 24h" value={m.api.stats24h.total} />
        <Stat label="API 7 nap" value={m.api.stats7d.total} />
        <Stat label="Átlag válaszidő (ms)" value={Math.round(m.api.stats.avgLatencyMs)} />
        <Stat label="Becsült költség USD" value={m.api.stats.estimatedCostUsd.toFixed(4)} />
      </div>

      <section className="rounded-xl border p-4 space-y-2">
        <h2 className="font-semibold">Katalógus szinkron</h2>
        <p className="text-sm text-muted">
          Utolsó: {m.catalog.lastSyncedAt ?? '—'} · {m.catalog.productCount} termék indexelve
        </p>
        <button type="button" onClick={syncCatalog} className="rounded-lg border px-3 py-1.5 text-sm font-medium">
          Szinkron most
        </button>
      </section>

      <section className="rounded-xl border p-4 space-y-2">
        <h2 className="font-semibold">Regressziós benchmark</h2>
        {m.benchmark ? (
          <p className="text-sm">
            Utolsó futás: {new Date(m.benchmark.ranAt).toLocaleString('hu-HU')} – {m.benchmark.passed}/
            {m.benchmark.total} teszt OK
          </p>
        ) : (
          <p className="text-sm text-muted">Még nem futott benchmark.</p>
        )}
        <ul className="text-xs space-y-1">
          {m.benchmark &&
            Object.entries(m.benchmark.fieldAccuracy).map(([f, v]) => (
              <li key={f}>
                {f}: {v.correct}/{v.total}
              </li>
            ))}
        </ul>
        <button type="button" onClick={runBenchmark} className="rounded-lg bg-violet-600 text-white px-3 py-1.5 text-sm">
          Benchmark futtatás
        </button>
        {benchMsg && <p className="text-sm text-muted">{benchMsg}</p>}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/dashboard/gulumen-ai/storage"
          className="rounded-lg border px-4 py-2 text-sm font-medium"
        >
          Tárhely és memória
        </Link>
        <button type="button" onClick={exportBackup} className="rounded-lg border px-4 py-2 text-sm font-medium">
          Tudásbázis export (JSON)
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  )
}