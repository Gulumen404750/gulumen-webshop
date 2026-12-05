'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Stats = {
  policyVersion: string
  legalNotice: string
  ownedLearningLive: boolean
  userCollectionEnvLive: boolean
  userCollectionPaused: boolean
  userCollectionEffective: boolean
  collectionLive: boolean
  granted: number
  declined: number
  revoked: number
  totalDeclared: number
  consentRate: number | null
  learningExampleEntries: number
  centralLearningImagesTotal: number
  centralLearningImagesConsentGranted: number
  approvedKnowledgeEntries: number
  pendingKnowledgeEntries: number
  catalogKnowledgeProducts: number
  knowledgeGrowth7d: number
  knowledgeGrowth30d: number
  lastSuccessfulBackupAt: string | null
  lastSuccessfulBackupKind: string | null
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
  const [pauseBusy, setPauseBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/gulumen-ai/consent')
    if (res.ok) setStats(await res.json())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const toggleUserPause = async () => {
    if (!stats) return
    setPauseBusy(true)
    try {
      const res = await fetch('/api/admin/gulumen-ai/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pause: !stats.userCollectionPaused }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.stats) setStats(data.stats)
      }
    } finally {
      setPauseBusy(false)
    }
  }

  if (!stats) return <p className="text-muted">Betöltés…</p>

  const ratePct = stats.consentRate != null ? (stats.consentRate * 100).toFixed(1) : '—'

  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/dashboard/gulumen-ai" className="text-sm text-violet-600 hover:underline">
        ← Gulumen AI
      </Link>
      <h1 className="text-2xl font-heading font-bold">AI tanulás és hozzájárulások</h1>

      <section className="rounded-xl border p-4 space-y-2 text-sm">
        <p>
          Szabályzat: <code className="text-xs">{stats.policyVersion}</code> · Jogi állapot:{' '}
          <strong>{stats.legalNotice}</strong>
        </p>
        <p>
          Tulajdonosi tanulás (katalógus, oktató anyag):{' '}
          <strong className={stats.ownedLearningLive ? 'text-emerald-600' : 'text-amber-600'}>
            {stats.ownedLearningLive ? 'aktív (GULUMEN_AI_OWNED_LEARNING_LIVE)' : 'szünetel'}
          </strong>
        </p>
        <p>
          Felhasználói tanulási gyűjtés (hozzájárulás + env):{' '}
          <strong className={stats.userCollectionEffective ? 'text-emerald-600' : 'text-muted'}>
            {stats.userCollectionEffective
              ? 'aktív'
              : stats.userCollectionEnvLive
                ? stats.userCollectionPaused
                  ? 'admin által szüneteltetve'
                  : 'kikapcsolva'
                : 'env kikapcsolva (GULUMEN_AI_TRAINING_COLLECTION_LIVE)'}
          </strong>
        </p>
        {stats.userCollectionEnvLive && (
          <button
            type="button"
            disabled={pauseBusy}
            onClick={() => void toggleUserPause()}
            className="mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-violet-500/10 disabled:opacity-50"
          >
            {stats.userCollectionPaused ? 'Felhasználói gyűjtés folytatása' : 'Felhasználói gyűjtés azonnali leállítása'}
          </button>
        )}
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Hozzájárulók" value={stats.granted} />
        <Stat label="Elutasítók" value={stats.declined} />
        <Stat label="Visszavonók" value={stats.revoked} />
        <Stat label="Arány (elfogad / válasz)" value={`${ratePct}%`} />
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Jóváhagyott tudás" value={stats.approvedKnowledgeEntries} />
        <Stat label="Moderálásra vár" value={stats.pendingKnowledgeEntries} />
        <Stat label="Katalógus tudás (termék)" value={stats.catalogKnowledgeProducts} />
        <Stat label="7 / 30 nap új bejegyzés" value={`${stats.knowledgeGrowth7d} / ${stats.knowledgeGrowth30d}`} />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Stat label="Tanulási példa rekordok" value={stats.learningExampleEntries} />
        <Stat
          label="Képek jogosult / összes (központi)"
          value={`${stats.centralLearningImagesConsentGranted} / ${stats.centralLearningImagesTotal}`}
        />
      </section>

      <section className="rounded-lg border p-3 text-sm">
        <p className="text-xs text-muted">Utolsó sikeres AI mentés</p>
        <p className="font-mono text-xs">
          {stats.lastSuccessfulBackupAt
            ? `${stats.lastSuccessfulBackupAt} (${stats.lastSuccessfulBackupKind ?? '?'})`
            : 'Még nincs sikeres futás'}
        </p>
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