'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

type Scenario = { id: string; label: string }

type LabState = {
  collectionLive: boolean
  ownModelsAvailable: boolean
  benchmarkNote: string
  exportSchema: string
  scenarios: Scenario[]
  log: string[]
}

export default function AiTanitasProbaPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [scenario, setScenario] = useState('corrected')
  const [reviewOverride, setReviewOverride] = useState<'default' | 'true' | 'false'>('default')
  const [state, setState] = useState<LabState>({
    collectionLive: false,
    ownModelsAvailable: false,
    benchmarkNote: '',
    exportSchema: '',
    scenarios: [],
    log: [],
  })

  const push = useCallback((line: string) => {
    setState((s) => ({ ...s, log: [...s.log, `${new Date().toLocaleTimeString('hu-HU')}: ${line}`] }))
  }, [])

  useEffect(() => {
    fetch('/api/gulumen-ai/learning-lab')
      .then((r) => {
        setEnabled(r.ok)
        return r.ok ? r.json() : null
      })
      .then((j) => {
        if (!j) return
        setState((s) => ({
          ...s,
          collectionLive: Boolean(j.collectionLive),
          ownModelsAvailable: Boolean(j.ownModelsAvailable),
          benchmarkNote: typeof j.benchmarkNote === 'string' ? j.benchmarkNote : '',
          exportSchema: typeof j.exportSchema === 'string' ? j.exportSchema : '',
          scenarios: Array.isArray(j.scenarios) ? j.scenarios : [],
        }))
        if (j.scenarios?.[0]?.id) setScenario(j.scenarios[0].id)
      })
      .catch(() => setEnabled(false))
  }, [])

  async function run(action: string) {
    const res = await fetch('/api/gulumen-ai/learning-lab', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        scenario,
        ...(reviewOverride !== 'default'
          ? { productDataReviewConfirmed: reviewOverride === 'true' }
          : {}),
      }),
    })
    const j = await res.json().catch(() => ({}))
    push(`${action} [${scenario}]: ${res.status} ${JSON.stringify(j)}`)
  }

  if (enabled === false) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-10 space-y-4">
        <h1 className="text-2xl font-bold">AI tanulás – próbaoldal</h1>
        <p className="text-muted">
          A labor jelenleg nem elérhető. Állítsd be <code>GULUMEN_AI_LEARNING_LAB=1</code> és nem éles APP
          URL-t.
        </p>
        <Link href="/ai-tanitas" className="text-violet-600 underline">
          Vissza az AI-tanítás tájékoztatóhoz
        </Link>
      </main>
    )
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="rounded-xl border border-amber-500/60 bg-amber-500/10 p-4">
        <p className="font-semibold text-amber-900 dark:text-amber-200">TESZT – nem éles tanulás</p>
        <p className="text-sm mt-1">
          Gyűjtés csak hozzájárulással és{' '}
          <code className="text-xs">GULUMEN_AI_TRAINING_COLLECTION_LIVE=true</code> mellett. Élesen alapból
          kikapcsolva marad – itt csak a próbalabor fut.
        </p>
      </div>
      <h1 className="text-2xl font-bold">AI mezőtanulás – próba (#210 bővítés)</h1>
      <p className="text-sm text-muted">
        Teszteld: javított mező, megerősített vs átnézés nélküli változatlan AI, kézi kitöltés, ingest 0
        hozzájárulás nélkül, appendix, export ({' '}
        <code className="text-xs">gulumen-structured-field-rules/1.1</code>), benchmark (mezők + ms),
        hozzájárulás visszavonása. Az éles varázslóban az „Átnéztem, a termékadatok helyesek.” jelölőnégyzet
        szükséges a változatlan AI tanításához.
      </p>
      <p className="text-sm">
        Gyűjtés aktív env szerint: <strong>{state.collectionLive ? 'igen' : 'nem'}</strong>
      </p>
      {state.benchmarkNote ? (
        <p className="text-xs text-muted border border-[var(--border)] rounded-lg p-3">{state.benchmarkNote}</p>
      ) : null}
      <label className="block text-sm">
        <span className="font-medium">Forgatókönyv</span>
        <select
          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2"
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
        >
          {state.scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="font-medium">„Átnéztem…” (labor felülírás)</span>
        <select
          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2"
          value={reviewOverride}
          onChange={(e) => setReviewOverride(e.target.value as 'default' | 'true' | 'false')}
        >
          <option value="default">Forgatókönyv alapértelmezett</option>
          <option value="true">Igen – termékadatok helyesek</option>
          <option value="false">Nem – nincs megerősítés</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm"
          onClick={() => void run('preview_signals')}
        >
          Jelzések előnézete
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium"
          onClick={() => void run('ingest')}
        >
          Betöltés tudástárba
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm"
          onClick={() => void run('appendix')}
        >
          Vision appendix (más fiók is látja)
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm"
          onClick={() => void run('export_structured')}
        >
          Export ({state.exportSchema || '…'})
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm"
          onClick={() => void run('benchmark')}
        >
          Benchmark (ms)
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-red-500/50 text-red-700 text-sm"
          onClick={() => void run('revoke')}
        >
          Hozzájárulás visszavonása
        </button>
      </div>
      <pre className="text-xs bg-black/5 dark:bg-white/5 p-4 rounded-xl overflow-auto max-h-96">
        {state.log.join('\n') || 'Még nincs esemény.'}
      </pre>
      <Link href="/ai-tanitas" className="text-violet-600 underline text-sm">
        AI-tanítás tájékoztató
      </Link>
    </main>
  )
}