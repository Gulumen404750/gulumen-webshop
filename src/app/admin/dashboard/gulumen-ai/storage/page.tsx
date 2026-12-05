'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type StoragePayload = {
  current: {
    databasePretty: string
    aiTablesPretty: string
    textKnowledgePretty: string
    vectorPretty: string
    cachePretty: string
    learnedExampleCount: number
    usagePercent: number | null
    quotaPretty: string | null
    warnings: string[]
    images: {
      learningEntriesWithRefs: number
      uniqueImageUrls: number
      metadataUrlPretty: string
      note: string
    }
    host: { totalBytes: number | null; freeBytes: number | null }
    tableBreakdown: { table: string; pretty: string }[]
  }
  growth: {
    growth: { dailyBytes: number | null; weeklyBytes: number | null; monthlyBytes: number | null }
    projectedFullAt: string | null
    estimatedMonthlyCostUsd: number | null
    costNote?: string
    snapshotCount: number
  } | null
  backups: Array<{ version: number; byteSize: number; storageKind: string; storagePath: string; createdAt: string }>
}

function bytesPretty(n: number | null | undefined) {
  if (n == null) return '—'
  const abs = Math.abs(n)
  const sign = n < 0 ? '−' : '+'
  if (abs < 1024) return `${sign}${abs} B`
  if (abs < 1024 ** 2) return `${sign}${(abs / 1024).toFixed(1)} KiB`
  return `${sign}${(abs / 1024 ** 2).toFixed(2)} MiB`
}

export default function GulumenAiStoragePage() {
  const [data, setData] = useState<StoragePayload | null>(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/gulumen-ai/storage')
    if (res.ok) setData(await res.json())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function runBackup() {
    setMsg('')
    const res = await fetch('/api/admin/gulumen-ai/storage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'backup' }),
    })
    const j = await res.json()
    setMsg(res.ok ? `Mentés kész: v${j.backup?.version}` : j.error ?? 'hiba')
    void load()
  }

  async function fullExport() {
    const res = await fetch('/api/admin/gulumen-ai/export')
    const payload = await res.json()
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gulumen-ai-teljes-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!data) return <p className="text-muted">Mérés…</p>

  const { current: c, growth: g } = data
  const alertClass =
    c.warnings.includes('critical95')
      ? 'border-red-600 bg-red-50 dark:bg-red-950/30'
      : c.warnings.includes('warn85')
        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/20'
        : c.warnings.includes('warn70')
          ? 'border-yellow-500 bg-yellow-50'
          : 'border-[var(--border)]'

  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/dashboard/gulumen-ai/metrics" className="text-sm text-violet-600 hover:underline">
        ← AI teljesítmény
      </Link>
      <h1 className="text-2xl font-heading font-bold">Tárhely és memória</h1>
      <p className="text-sm text-muted">
        Valós PostgreSQL és (ha elérhető) host <code className="text-xs">df</code> mérés. Jóváhagyott tudást nem töröljük
        automatikusan.
      </p>

      {c.usagePercent != null && (
        <section className={`rounded-xl border-2 p-4 ${alertClass}`}>
          <p className="font-semibold">
            Adatbázis quota kihasználtság: {c.usagePercent.toFixed(1)}% ({c.databasePretty} / {c.quotaPretty})
          </p>
          <ul className="text-sm mt-2 list-disc pl-5">
            {c.warnings.includes('warn70') && <li>70% – figyelmeztetés</li>}
            {c.warnings.includes('warn85') && <li>85% – magas foglalás</li>}
            {c.warnings.includes('critical95') && <li>95% – kritikus</li>}
          </ul>
        </section>
      )}
      {c.usagePercent == null && (
        <p className="text-sm text-amber-800 dark:text-amber-200">
          Figyelmeztetési szintekhez állítsd be a Railway-en: <code>GULUMEN_AI_STORAGE_QUOTA_GB</code>
        </p>
      )}

      <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Stat label="Teljes adatbázis" value={c.databasePretty} />
        <Stat label="AI táblák összesen" value={c.aiTablesPretty} />
        <Stat label="Megtanult példák" value={c.learnedExampleCount} />
        <Stat label="Szöveges tudás" value={c.textKnowledgePretty} />
        <Stat label="Vektoros adat (embedding)" value={c.vectorPretty} />
        <Stat label="Vision gyorsítótár" value={c.cachePretty} />
        <Stat label="Kép URL hivatkozások" value={c.images.uniqueImageUrls} />
        <Stat label="URL meta méret" value={c.images.metadataUrlPretty} />
        {c.host.totalBytes != null && (
          <Stat label="Host összes" value={formatHost(c.host.totalBytes)} />
        )}
        {c.host.freeBytes != null && <Stat label="Host szabad" value={formatHost(c.host.freeBytes)} />}
      </section>

      <p className="text-xs text-muted">{c.images.note}</p>

      {g && (
        <section className="rounded-xl border p-4 space-y-2">
          <h2 className="font-semibold">Növekedés (pillanatképek: {g.snapshotCount})</h2>
          <ul className="text-sm space-y-1">
            <li>Napi: {bytesPretty(g.growth.dailyBytes)}</li>
            <li>Heti: {bytesPretty(g.growth.weeklyBytes)}</li>
            <li>Havi: {bytesPretty(g.growth.monthlyBytes)}</li>
            <li>
              Várható telítődés (heti trend, ha quota beállítva):{' '}
              {g.projectedFullAt ? new Date(g.projectedFullAt).toLocaleString('hu-HU') : '—'}
            </li>
            <li>
              Üzemeltetési költség (tárhely):{' '}
              {g.estimatedMonthlyCostUsd != null ? `~$${g.estimatedMonthlyCostUsd.toFixed(4)} / hó` : g.costNote}
            </li>
          </ul>
        </section>
      )}

      <section className="rounded-xl border p-4">
        <h2 className="font-semibold mb-2">AI táblák foglalása (PostgreSQL)</h2>
        <ul className="text-xs font-mono space-y-1 max-h-64 overflow-y-auto">
          {c.tableBreakdown.map((t) => (
            <li key={t.table} className="flex justify-between gap-4">
              <span>{t.table}</span>
              <span>{t.pretty}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={runBackup}
          className="rounded-lg bg-violet-600 text-white px-4 py-2 text-sm font-semibold"
        >
          Verziózott mentés most
        </button>
        <button type="button" onClick={fullExport} className="rounded-lg border px-4 py-2 text-sm font-medium">
          Teljes export (költözéshez)
        </button>
      </section>
      {msg && <p className="text-sm text-muted">{msg}</p>}

      <section className="rounded-xl border p-4">
        <h2 className="font-semibold mb-2">Mentések (DB meta)</h2>
        <ul className="text-xs space-y-1">
          {data.backups.map((b) => (
            <li key={b.version}>
              v{b.version} · {b.storageKind} · {(b.byteSize / 1024).toFixed(1)} KiB · {b.createdAt}
              <br />
              <span className="text-muted break-all">{b.storagePath}</span>
            </li>
          ))}
          {data.backups.length === 0 && <li className="text-muted">Még nincs mentés – cron vagy manuális.</li>}
        </ul>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-lg font-bold tabular-nums">{value}</p>
    </div>
  )
}

function formatHost(bytes: number) {
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(0)} MiB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GiB`
}