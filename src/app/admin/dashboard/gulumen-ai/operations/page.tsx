'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Dash = {
  measuredAt: string
  ownedLearningLive: boolean
  userCollectionEnvLive: boolean
  aiCost24hUsd: number
  aiRequests24h: number
  learning: {
    lastSuccessfulAt: string | null
    nextScheduledAt: string
    catalogLastSyncedAt: string | null
    learnedCatalogProducts: number
    newKnowledgeToday: number
    approvedKnowledgeTotal: number
  }
  backup: {
    lastSuccessfulAt: string | null
    lastKind: string | null
    nextScheduledAt: string
  }
  storage: {
    databasePretty: string
    centralStoreCount: number
    learnedExampleCount: number
  }
  consent: {
    granted: number
    declined: number
    revoked: number
    consentRate: number | null
  } | null
  lastFailedCron: { task: string | null; at: string; snapshot: unknown } | null
}

export default function GulumenAiOperationsPage() {
  const [data, setData] = useState<Dash | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/gulumen-ai/operations')
    if (res.ok) setData(await res.json())
  }, [])

  useEffect(() => {
    void load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [load])

  if (!data) return <p className="text-muted">Betöltés…</p>

  const rate =
    data.consent?.consentRate != null ? `${(data.consent.consentRate * 100).toFixed(1)}%` : '—'

  return (
    <div className="space-y-8 max-w-5xl">
      <Link href="/admin/dashboard/gulumen-ai" className="text-sm text-violet-600 hover:underline">
        ← Gulumen AI
      </Link>
      <h1 className="text-2xl font-heading font-bold">AI tanulás – üzemeltetés</h1>
      <p className="text-xs text-muted">Mérés: {data.measuredAt}</p>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <Card
          title="Tanulás állapota"
          value={data.ownedLearningLive ? 'Tulajdonosi: aktív' : 'Tulajdonosi: szünetel'}
        />
        <Card
          title="Felhasználói gyűjtés (env)"
          value={data.userCollectionEnvLive ? 'BE (jogi feltétel mellett)' : 'KI'}
        />
        <Card title="Utolsó sikeres tanulás cron" value={fmt(data.learning.lastSuccessfulAt)} />
        <Card title="Következő tanulás (UTC)" value={fmt(data.learning.nextScheduledAt)} />
        <Card title="Ma új tudásbejegyzés" value={data.learning.newKnowledgeToday} />
        <Card title="Jóváhagyott tudás összesen" value={data.learning.approvedKnowledgeTotal} />
        <Card title="Megtanult katalógus termék" value={data.learning.learnedCatalogProducts} />
        <Card title="Központi tanulási képek" value={data.storage.centralStoreCount} />
        <Card title="Utolsó sikeres mentés" value={fmt(data.backup.lastSuccessfulAt)} />
        <Card title="Következő mentés (UTC)" value={fmt(data.backup.nextScheduledAt)} />
        <Card title="AI költség (24h USD)" value={data.aiCost24hUsd.toFixed(4)} />
        <Card title="AI kérések (24h)" value={data.aiRequests24h} />
        <Card title="Tudásbázis méret (DB)" value={data.storage.databasePretty} />
        <Card
          title="Hozzájárulás"
          value={`${data.consent?.granted ?? 0} / ${data.consent?.declined ?? 0} / ${data.consent?.revoked ?? 0} (elfogad / elutasít / vissza)`}
        />
        <Card title="Hozzájárulási arány" value={rate} />
      </section>

      {data.lastFailedCron && (
        <section className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          <h2 className="font-semibold text-amber-800 dark:text-amber-200">Utolsó sikertelen cron</h2>
          <p>
            {data.lastFailedCron.task} · {fmt(data.lastFailedCron.at)}
          </p>
          <pre className="text-xs mt-2 overflow-auto">{JSON.stringify(data.lastFailedCron.snapshot, null, 2)}</pre>
        </section>
      )}

      <p className="text-xs text-muted">
        Ütemezés: GitHub Actions `gulumen-ai-cron.yml` (03:00 / 04:00 UTC) CRON_SECRET Bearer-rel. Admin részletek:{' '}
        <Link href="/admin/dashboard/gulumen-ai/consent" className="underline">
          hozzájárulások
        </Link>
        .
      </p>
    </div>
  )
}

function Card({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted">{title}</p>
      <p className="font-bold tabular-nums">{value}</p>
    </div>
  )
}

function fmt(iso: string | null) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('hu-HU', { timeZone: 'Europe/Budapest' })
  } catch {
    return iso
  }
}