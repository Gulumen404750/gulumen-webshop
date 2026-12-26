'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'A visszaállítás sikertelen.')
        return
      }
      setDone(true)
    } catch {
      setError('A visszaállítás sikertelen.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return <p className="text-muted">A jelszó megváltozott. Jelentkezz be az új jelszóval.</p>
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-medium">
        Új jelszó
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
        />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading || !token}
        className="w-full rounded-lg bg-accent py-2 font-heading font-semibold text-white disabled:opacity-50"
      >
        Jelszó mentése
      </button>
    </form>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <h1 className="font-heading text-2xl font-bold mb-4">Új jelszó</h1>
      <Suspense fallback={<p className="text-muted">Betöltés…</p>}>
        <ResetPasswordForm />
      </Suspense>
      <p className="mt-6 text-sm">
        <Link href="/profil" className="text-accent hover:underline">
          Belépés
        </Link>
      </p>
    </div>
  )
}
