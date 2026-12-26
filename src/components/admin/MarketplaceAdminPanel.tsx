'use client'

import { useEffect, useState } from 'react'

type Fees = { sellerPercent: number; buyerPercent: number }

export function MarketplaceAdminPanel({ initialFees }: { initialFees: Fees }) {
  const [fees, setFees] = useState(initialFees)
  const [disputes, setDisputes] = useState<
    Array<{ id: string; subject: string; status: string; reporter: { email: string } }>
  >([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    fetch('/api/admin/marketplace/disputes', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setDisputes(d.disputes ?? []))
  }, [])

  async function saveFees(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/marketplace/fees', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fees),
    })
    setMsg(res.ok ? 'Jutalék mentve' : 'Hiba')
  }

  async function resolveDispute(id: string) {
    await fetch('/api/admin/marketplace/disputes', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'resolved' }),
    })
    setDisputes((d) => d.filter((x) => x.id !== id))
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={saveFees} className="rounded-xl border border-[var(--border)] p-5 space-y-4">
        <h2 className="font-semibold">Jutalékok (%)</h2>
        <label className="block text-sm">
          Eladó %
          <input
            type="number"
            className="w-full border rounded px-2 py-1 mt-1"
            value={fees.sellerPercent}
            onChange={(e) => setFees((f) => ({ ...f, sellerPercent: Number(e.target.value) }))}
          />
        </label>
        <label className="block text-sm">
          Vevő %
          <input
            type="number"
            className="w-full border rounded px-2 py-1 mt-1"
            value={fees.buyerPercent}
            onChange={(e) => setFees((f) => ({ ...f, buyerPercent: Number(e.target.value) }))}
          />
        </label>
        <button type="submit" className="px-4 py-2 bg-accent text-white rounded-lg text-sm">
          Mentés
        </button>
        {msg && <p className="text-sm text-muted">{msg}</p>}
        <p className="text-xs text-muted">
          CSV:{' '}
          {/* API fájlletöltés, nem App Router oldal. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/admin/products/variants/export" className="underline">
            shop változat export
          </a>
        </p>
      </form>
      <section className="rounded-xl border border-[var(--border)] p-5">
        <h2 className="font-semibold mb-4">Panaszok</h2>
        {disputes.length === 0 ? (
          <p className="text-sm text-muted">Nincs nyitott panasz.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {disputes.map((d) => (
              <li key={d.id} className="flex justify-between gap-2 border-b pb-2">
                <span>
                  {d.subject} ({d.reporter.email}) – {d.status}
                </span>
                {d.status === 'open' && (
                  <button type="button" className="text-accent underline" onClick={() => resolveDispute(d.id)}>
                    Lezár
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}