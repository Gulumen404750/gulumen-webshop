'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

type LabState = {
  collectionLive: boolean
  log: string[]
}

export default function AiTanitasProbaPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [state, setState] = useState<LabState>({ collectionLive: false, log: [] })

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
        if (j) setState((s) => ({ ...s, collectionLive: Boolean(j.collectionLive) }))
      })
      .catch(() => setEnabled(false))
  }, [])

  async function run(action: string) {
    const res = await fetch('/api/gulumen-ai/learning-lab', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const j = await res.json().catch(() => ({}))
    push(`${action}: ${res.status} ${JSON.stringify(j)}`)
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
          kikapcsolva marad.
        </p>
      </div>
      <h1 className="text-2xl font-bold">AI mezőtanulás – próba</h1>
      <p className="text-sm text-muted">
        1) Fogadd el az AI-hozzájárulást a profil/felugró ablakban. 2) Injektálj mintát. 3) Másik fiókkal nézd az
        appendixet. 4) Visszavonás után ellenőrizd, hogy a szabályok kiesnek.
      </p>
      <p className="text-sm">
        Gyűjtés aktív env szerint: <strong>{state.collectionLive ? 'igen' : 'nem'}</strong>
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium"
          onClick={() => void run('ingest')}
        >
          Minta betöltése (Higgins javítás)
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm"
          onClick={() => void run('appendix')}
        >
          Vision appendix lekérése
        </button>
        <button
          type="button"
          className="px-4 py-2 rounded-lg border border-red-500/50 text-red-700 text-sm"
          onClick={() => void run('revoke')}
        >
          Hozzájárulás visszavonása (teszt)
        </button>
      </div>
      <pre className="text-xs bg-black/5 dark:bg-white/5 p-4 rounded-xl overflow-auto max-h-80">
        {state.log.join('\n') || 'Még nincs esemény.'}
      </pre>
      <Link href="/ai-tanitas" className="text-violet-600 underline text-sm">
        AI-tanítás tájékoztató
      </Link>
    </main>
  )
}