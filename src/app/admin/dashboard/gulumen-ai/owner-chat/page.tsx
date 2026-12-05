'use client'

import Link from 'next/link'
import { useState } from 'react'

type Msg = { role: 'user' | 'assistant'; text: string }

export default function GulumenAiOwnerChatPage() {
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [saveNext, setSaveNext] = useState(false)
  const [title, setTitle] = useState('Tulajdonosi utasítás')
  const [note, setNote] = useState('')

  async function send() {
    const text = input.trim()
    if (!text || busy) return
    setBusy(true)
    setInput('')
    const history: Msg[] = [...messages, { role: 'user', text }]
    setMessages(history)
    try {
      const res = await fetch('/api/admin/gulumen-ai/owner-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history,
          saveToKnowledge: saveNext,
          saveTitle: title,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setMessages((m) => [...m, { role: 'assistant', text: data.text }])
        if (data.savedEntryId) setNote(`Mentve moderálásra: ${data.savedEntryId}`)
      } else setNote(data.error ?? 'hiba')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/dashboard/gulumen-ai/training" className="text-sm text-violet-600 hover:underline">
        ← AI tanítása
      </Link>
      <h1 className="text-2xl font-heading font-bold">Tulajdonosi AI-beszélgetés</h1>
      <p className="text-sm text-muted">
        Ugyanaz a központi GULUMEN motor, elkülönítve a nyilvános vásárlói chattől. Nem módosít rendszerszabályokat
        automatikusan.
      </p>

      <div className="rounded-xl border min-h-[280px] p-4 space-y-3 bg-[var(--card-bg)]">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`text-sm whitespace-pre-wrap ${m.role === 'user' ? 'text-foreground' : 'text-muted border-l-2 border-violet-500 pl-3'}`}
          >
            <strong>{m.role === 'user' ? 'Te' : 'GULUMEN AI'}:</strong> {m.text}
          </div>
        ))}
        {messages.length === 0 && <p className="text-sm text-muted">Kezdj el tanítani szövegesen…</p>}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={saveNext} onChange={(e) => setSaveNext(e.target.checked)} />
        Következő válasz mentése a tudásbázisba (moderálásra)
      </label>
      {saveNext && (
        <input
          className="w-full rounded-lg border px-3 py-2 text-sm"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tudás címe"
        />
      )}

      <div className="flex gap-2">
        <textarea
          className="flex-1 min-h-[80px] rounded-lg border px-3 py-2 text-sm"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Új szabály, példa vagy kérdés…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void send()
            }
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={send}
          className="self-end rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          Küldés
        </button>
      </div>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  )
}