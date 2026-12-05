'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

type Entry = {
  id: string
  kind: string
  status: string
  title: string | null
  body: string
  createdAt: string
}

type LogRow = {
  id: string
  action: string
  entryId: string | null
  note: string | null
  createdAt: string
}

export default function GulumenAiTrainingPage() {
  const [pending, setPending] = useState<Entry[]>([])
  const [approved, setApproved] = useState<Entry[]>([])
  const [logs, setLogs] = useState<LogRow[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [approveNow, setApproveNow] = useState(true)
  const [testUrls, setTestUrls] = useState('')
  const [testHint, setTestHint] = useState('')
  const [testResult, setTestResult] = useState('')
  const [msg, setMsg] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [uploadBusy, setUploadBusy] = useState(false)

  const load = useCallback(async () => {
    const [p, a, l] = await Promise.all([
      fetch('/api/admin/gulumen-ai/knowledge?status=pending_review').then((r) => r.json()),
      fetch('/api/admin/gulumen-ai/knowledge?status=approved&kind=vision_example').then((r) => r.json()),
      fetch('/api/admin/gulumen-ai/learning-log').then((r) => r.json()),
    ])
    setPending(p.entries ?? [])
    setApproved(a.entries ?? [])
    setLogs(l.logs ?? [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function addKnowledge() {
    setMsg('')
    const res = await fetch('/api/admin/gulumen-ai/knowledge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim() || undefined,
        body,
        kind: 'instruction',
        approveImmediately: approveNow,
      }),
    })
    if (res.ok) {
      setTitle('')
      setBody('')
      setMsg('Tudás mentve.')
      void load()
    } else setMsg('Mentés sikertelen.')
  }

  async function moderate(id: string, action: 'approve' | 'reject' | 'archive') {
    await fetch(`/api/admin/gulumen-ai/knowledge/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    void load()
  }

  async function runVisionTest() {
    setTestResult('')
    const imageUrls = testUrls
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean)
    const res = await fetch('/api/admin/gulumen-ai/test-vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrls, sellerHint: testHint || undefined, saveDraft: true }),
    })
    const data = await res.json()
    setTestResult(res.ok ? JSON.stringify(data.suggestion, null, 2) : data.error ?? 'failed')
    void load()
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/dashboard/gulumen-ai" className="text-sm text-violet-600 hover:underline">
          ← Gulumen AI áttekintés
        </Link>
        <h1 className="text-2xl font-heading font-bold w-full">AI tanítása</h1>
        <p className="text-sm text-muted w-full">
          Jóváhagyott tudás kerül a vásárlói asszisztensbe és az aukciós képfelismerésbe. Eladói javítások előbb
          moderálásra várnak.
        </p>
        <div className="flex flex-wrap gap-2 w-full">
          <Link
            href="/admin/dashboard/gulumen-ai/owner-chat"
            className="rounded-lg border px-3 py-1.5 text-sm font-medium"
          >
            Tulajdonosi beszélgetés
          </Link>
          <Link
            href="/admin/dashboard/gulumen-ai/metrics"
            className="rounded-lg border px-3 py-1.5 text-sm font-medium"
          >
            Teljesítmény
          </Link>
        </div>
      </div>

      <section className="rounded-xl border border-[var(--border)] p-4 space-y-3">
        <h2 className="font-semibold">Tömeges dokumentum feltöltés</h2>
        <p className="text-sm text-muted">
          PDF, TXT, DOCX, CSV, XLSX, JSON – a kinyert szöveg moderálásra kerül, nem közös tudás automatikusan.
        </p>
        <input
          type="file"
          accept=".pdf,.txt,.docx,.csv,.xlsx,.xls,.json,image/*"
          disabled={uploadBusy}
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setUploadBusy(true)
            setMsg('')
            try {
              const fd = new FormData()
              fd.set('file', file)
              if (file.type.startsWith('image/')) {
                const url = window.prompt('Kép CDN URL a vision elemzéshez (opcionális):')
                if (url) {
                  fd.set('analyzeImage', '1')
                  fd.set('imageUrl', url)
                }
              }
              const res = await fetch('/api/admin/gulumen-ai/documents', { method: 'POST', body: fd })
              const data = await res.json()
              setMsg(res.ok ? `Feltöltve – moderálás: ${data.entry?.id ?? 'ok'}` : data.error ?? 'upload_failed')
              void load()
            } finally {
              setUploadBusy(false)
              e.target.value = ''
            }
          }}
        />
      </section>

      <section className="rounded-xl border border-[var(--border)] p-4 space-y-3">
        <h2 className="font-semibold">Új tudás / utasítás</h2>
        <input
          className="w-full rounded-lg border px-3 py-2 text-sm bg-background"
          placeholder="Cím (opcionális)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="w-full min-h-[120px] rounded-lg border px-3 py-2 text-sm bg-background"
          placeholder="Szöveges utasítás vagy tudás…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={approveNow} onChange={(e) => setApproveNow(e.target.checked)} />
          Azonnali jóváhagyás (tulajdonosi utasítás)
        </label>
        <button
          type="button"
          onClick={addKnowledge}
          className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Mentés
        </button>
        {msg && <p className="text-sm text-muted">{msg}</p>}
      </section>

      <section className="rounded-xl border border-[var(--border)] p-4 space-y-3">
        <h2 className="font-semibold">Termékfotó teszt (központi asszisztens vision)</h2>
        <textarea
          className="w-full min-h-[80px] rounded-lg border px-3 py-2 text-sm bg-background"
          placeholder="Kép URL-ek (soronként vagy vesszővel)"
          value={testUrls}
          onChange={(e) => setTestUrls(e.target.value)}
        />
        <input
          className="w-full rounded-lg border px-3 py-2 text-sm bg-background"
          placeholder="Eladói hint (opcionális)"
          value={testHint}
          onChange={(e) => setTestHint(e.target.value)}
        />
        <button
          type="button"
          onClick={runVisionTest}
          className="rounded-lg border border-violet-500 px-4 py-2 text-sm font-semibold text-violet-700"
        >
          Elemzés + piszkozat napló
        </button>
        {testResult && (
          <pre className="text-xs overflow-x-auto rounded-lg bg-[var(--border)]/40 p-3 max-h-64">{testResult}</pre>
        )}
      </section>

      <section className="rounded-xl border border-amber-500/40 p-4">
        <h2 className="font-semibold mb-3">Jóváhagyásra vár ({pending.length})</h2>
        {selected.size > 0 && (
          <div className="flex gap-2 mb-3">
            <button
              type="button"
              className="text-sm font-semibold text-green-700"
              onClick={async () => {
                await fetch('/api/admin/gulumen-ai/knowledge/bulk', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ids: [...selected], action: 'approve' }),
                })
                setSelected(new Set())
                void load()
              }}
            >
              Tömeges jóváhagyás ({selected.size})
            </button>
            <button type="button" className="text-sm text-muted" onClick={() => setSelected(new Set())}>
              Kijelölés törlése
            </button>
          </div>
        )}
        <ul className="space-y-4 text-sm">
          {pending.map((e) => (
            <li key={e.id} className="border-b border-[var(--border)] pb-3">
              <label className="flex gap-2 items-start">
                <input
                  type="checkbox"
                  checked={selected.has(e.id)}
                  onChange={(ev) => {
                    setSelected((prev) => {
                      const next = new Set(prev)
                      if (ev.target.checked) next.add(e.id)
                      else next.delete(e.id)
                      return next
                    })
                  }}
                />
                <span className="flex-1">
              <p className="font-medium">{e.title ?? e.kind}</p>
              <pre className="text-xs whitespace-pre-wrap mt-1 text-muted max-h-40 overflow-y-auto">{e.body}</pre>
              <div className="flex gap-2 mt-2">
                <button type="button" className="text-green-700 font-semibold" onClick={() => moderate(e.id, 'approve')}>
                  Jóváhagy
                </button>
                <button type="button" className="text-red-600" onClick={() => moderate(e.id, 'reject')}>
                  Elutasít
                </button>
                <button type="button" className="text-muted" onClick={() => moderate(e.id, 'archive')}>
                  Archivál
                </button>
              </div>
                </span>
              </label>
            </li>
          ))}
          {pending.length === 0 && <li className="text-muted">Nincs függőben.</li>}
        </ul>
      </section>

      <section className="rounded-xl border border-[var(--border)] p-4">
        <h2 className="font-semibold mb-2">Jóváhagyott vision példák (minták)</h2>
        <ul className="text-xs space-y-2 max-h-48 overflow-y-auto">
          {approved.slice(0, 15).map((e) => (
            <li key={e.id}>
              <span className="font-medium">{e.title}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-[var(--border)] p-4">
        <h2 className="font-semibold mb-2">Tanulási napló</h2>
        <ul className="text-xs space-y-1 max-h-56 overflow-y-auto font-mono">
          {logs.map((l) => (
            <li key={l.id}>
              {l.createdAt} · {l.action} · {l.entryId ?? '—'} {l.note ? `· ${l.note}` : ''}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}