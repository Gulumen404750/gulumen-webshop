'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

export default function AuctionBulkUploadPage() {
  const { t } = useLocale()
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return
    setBusy(true)
    setResult(null)
    try {
      const form = new FormData()
      form.set('file', file)
      const res = await fetch('/api/me/auction/bulk', { method: 'POST', body: form })
      const data = await res.json()
      setResult(JSON.stringify(data, null, 2))
    } catch (err) {
      setResult(err instanceof Error ? err.message : 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link href="/profil/aukcio" className="text-sm text-muted hover:text-accent">
        ← {t('auction.profile.title')}
      </Link>
      <h1 className="font-heading text-2xl font-bold mt-4 mb-2">{t('auction.profile.bulkUpload')}</h1>
      <p className="text-sm text-muted mb-6">
        CSV: title, description, startPriceHuf, durationDays, category (header sor kötelező).
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm"
        />
        <button
          type="submit"
          disabled={!file || busy}
          className="rounded-lg bg-violet-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {busy ? '…' : t('auction.profile.bulkUpload')}
        </button>
      </form>
      {result && (
        <pre className="mt-6 text-xs overflow-auto rounded-lg border border-[var(--border)] p-4">{result}</pre>
      )}
    </div>
  )
}