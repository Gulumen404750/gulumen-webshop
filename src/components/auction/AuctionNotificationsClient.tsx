'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

type Item = {
  id: string
  kind: string
  title: string
  body: string | null
  href: string | null
  readAt: string | null
  createdAt: string
}

export function AuctionNotificationsClient() {
  const [items, setItems] = useState<Item[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  async function load() {
    const res = await fetch('/api/me/auction/notifications')
    if (res.status === 401) {
      window.location.href = '/profil?login=1'
      return
    }
    const data = await res.json()
    setItems(data.items ?? [])
    setUnread(data.unread ?? 0)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  async function markAll() {
    await fetch('/api/me/auction/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    })
    void load()
  }

  async function markOne(id: string) {
    await fetch('/api/me/auction/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    void load()
  }

  if (loading) {
    return <p className="text-muted text-sm py-8 text-center">Betöltés…</p>
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">Aukciós értesítések</h1>
        {unread > 0 && (
          <button type="button" onClick={markAll} className="text-sm text-violet-500 hover:underline">
            Összes olvasott ({unread})
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-muted text-center py-12 rounded-2xl border border-dashed border-violet-500/30">
          Még nincs értesítésed. Figyelj egy aukciót, vagy licitálj – itt jelzünk, ha fontos történik.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={`rounded-2xl border p-4 transition-colors ${
                n.readAt ? 'border-[var(--border)] opacity-80' : 'border-violet-500/40 bg-violet-500/5'
              }`}
            >
              <div className="flex justify-between gap-2">
                <NotificationTitle n={n} onRead={() => markOne(n.id)} />
                {!n.readAt && <span className="shrink-0 w-2 h-2 rounded-full bg-violet-500 mt-2" aria-hidden />}
              </div>
              {n.body && <p className="text-sm text-muted mt-1">{n.body}</p>}
              <p className="text-xs text-muted mt-2">{new Date(n.createdAt).toLocaleString('hu-HU')}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function NotificationTitle({ n, onRead }: { n: Item; onRead: () => void }) {
  const inner = <span className="font-semibold text-foreground">{n.title}</span>
  if (n.href) {
    return (
      <Link href={n.href} className="hover:text-violet-400" onClick={onRead}>
        {inner}
      </Link>
    )
  }
  return inner
}