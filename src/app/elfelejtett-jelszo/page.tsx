'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'A kérés sikertelen.')
        return
      }
      setDone(true)
    } catch {
      setError('A kérés sikertelen.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <h1 className="font-heading text-2xl font-bold mb-4">Elfelejtett jelszó</h1>
      {done ? (
        <p className="text-muted">Ha van ilyen fiók, elküldtük a visszaállító levelet.</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block text-sm font-medium">
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
            />
          </label>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-accent py-2 font-heading font-semibold text-white disabled:opacity-50"
          >
            Visszaállító link küldése
          </button>
        </form>
      )}
      <p className="mt-6 text-sm">
        <Link href="/profil" className="text-accent hover:underline">
          Vissza a belépéshez
        </Link>
      </p>
    </div>
  )
}
