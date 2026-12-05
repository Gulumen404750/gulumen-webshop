'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import type { FreeShippingRulesConfig } from '@/lib/shipping/free-shipping-settings'

type Payload = {
  rules: FreeShippingRulesConfig
  couriers: Array<{ carrierId: string; label: string; mode: string }>
  realDispatchAllowed: boolean
}

export default function AdminShippingPage() {
  const [data, setData] = useState<Payload | null>(null)
  const [draft, setDraft] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/shipping/rules')
    if (res.ok) {
      const json = (await res.json()) as Payload
      setData(json)
      setDraft(JSON.stringify(json.rules, null, 2))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function save() {
    setMsg('')
    try {
      const parsed = JSON.parse(draft) as FreeShippingRulesConfig
      const res = await fetch('/api/admin/shipping/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: parsed }),
      })
      const json = await res.json()
      if (res.ok) {
        setMsg('Mentve.')
        setData((d) => (d ? { ...d, rules: json.rules } : d))
      } else setMsg(json.error ?? 'save_failed')
    } catch {
      setMsg('Érvénytelen JSON.')
    }
  }

  if (!data) return <p className="text-muted">Betöltés…</p>

  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/admin/dashboard" className="text-sm text-violet-600 hover:underline">
        ← Admin
      </Link>
      <h1 className="text-2xl font-heading font-bold">Központi szállítás</h1>
      <p className="text-sm text-muted">
        Ingyenes szállítás: webshop alapértelmezett <strong>25 000 Ft</strong> (HU). Outlet és aukció külön JSON
        szabályokkal. Futár: csak szimulált mód BÉTA alatt – valódi feladás tiltva szerződés nélkül.
      </p>

      <section className="rounded-xl border p-4 text-sm space-y-2">
        <h2 className="font-semibold">Futárszolgálatok (API előkészítés)</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {data.couriers.map((c) => (
            <li key={c.carrierId} className="rounded-lg border px-3 py-2">
              {c.label} · mód: <code>{c.mode}</code>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">
          Éles feladás: <strong>{data.realDispatchAllowed ? 'engedélyezett env' : 'tiltva'}</strong>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Ingyenes szállítási szabályok (JSON)</h2>
        <p className="text-xs text-muted">
          `byCountry`, `byCarrier` – ország és futár szerinti küszöb. Aukció `user` hirdetésre a webshop küszöb nem
          érvényes; eladó: `sellerOffersFreeShipping` a hirdetésben.
        </p>
        <textarea
          className="w-full min-h-[320px] font-mono text-xs rounded-xl border p-3 bg-background"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="button"
          onClick={() => void save()}
          className="rounded-xl bg-violet-600 text-white px-4 py-2 text-sm font-semibold"
        >
          Mentés
        </button>
        {msg && <p className="text-sm">{msg}</p>}
      </section>
    </div>
  )
}