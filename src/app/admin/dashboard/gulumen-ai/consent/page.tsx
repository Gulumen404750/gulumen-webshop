'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Stats = {
  policyVersion: string
  collectionLive: boolean
  granted: number
  declined: number
  revoked: number
  totalDeclared: number
  consentRate: number | null
  learningExampleEntries: number
  centralLearningImagesTotal: number
  centralLearningImagesConsentGranted: number
  recentLogs: Array<{
    id: string
    userId: string
    action: string
    policyVersion: string
    statusAfter: string
    createdAt: string
  }>
}

export default function GulumenAiConsentAdminPage() {
  const [stats, setStats] = useState<Stats | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/gulumen-ai/consent')
    if (res.ok) setStats(await res.json())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (!stats) return <p className="text-muted">Betöltés…</p>

  const ratePct = stats.consentRate != null ? (stats.consentRate * 100).toFixed(1) : '—'

  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/dashboard/gulumen-ai" className="text-sm text-violet-600 hover:underline">
        ← Gulumen AI
      </Link>
      <h1 className="text-2xl font-heading font-bold">AI-tanítási hozzájárulások</h1>
      <p className="text-sm text-muted">
        Szabályzat: <code className="text-xs">{stats.policyVersion}</code> · Hosszú távú gyűjtés:{' '}
        <strong>{stats.collectionLive ? 'aktív (env)' : 'szünetel (várt jogi OK)'}</strong>
      </p>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Hozzájárulók" value={stats.granted} />
        <Stat label="Elutasítók" value={stats.declined} />
        <Stat label="Visszavonók" value={stats.revoked} />
        <Stat label="Arány (elfogad / válasz)" value={`${ratePct}%`} />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Stat label="Tanulási példa rekordok" value={stats.learningExampleEntries} />
        <Stat
          label="Képek jogosult / összes (központi)"
          value={`${stats.centralLearningImagesConsentGranted} / ${stats.centralLearningImagesTotal}`}
        />
      </section>

      <section className="rounded-xl border p-4">
        <h2 className="font-semibold mb-2">Elfogadási napló (utolsó 50)</h2>
        <ul className="text-xs font-mono space-y-1 max-h-80 overflow-y-auto">
          {stats.recentLogs.map((l) => (
            <li key={l.id}>
              {l.createdAt} · {l.userId.slice(0, 10)}… · {l.action} → {l.statusAfter} · v{l.policyVersion}
            </li>
          ))}
          {stats.recentLogs.length === 0 && <li className="text-muted">Még nincs bejegyzés.</li>}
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