'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Copy, Pencil, Play, Trash2 } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { useRouter } from 'next/navigation'

type DraftRow = {
  id: string
  title: string
  coverImageUrl: string | null
  lastStep: number
  completionPercent: number
  imageCount: number
  updatedAt: string
}

const STEP_LABELS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet']

export default function AuctionDraftsPage() {
  const { t, locale } = useLocale()
  const router = useRouter()
  const [drafts, setDrafts] = useState<DraftRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/me/auction/drafts')
      if (!res.ok) throw new Error('load')
      const data = await res.json()
      setDrafts(data.drafts ?? [])
    } catch {
      setError(t('auction.draft.loadError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(id: string) {
    if (!window.confirm(t('auction.draft.deleteConfirm'))) return
    await fetch(`/api/me/auction/drafts/${id}`, { method: 'DELETE' })
    void load()
  }

  async function duplicate(id: string) {
    const res = await fetch(`/api/me/auction/drafts/${id}/duplicate`, { method: 'POST' })
    if (res.ok) void load()
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-heading text-2xl font-bold">{t('auction.draft.myDrafts')}</h1>
          <p className="text-sm text-muted mt-1">{t('auction.draft.subtitle')}</p>
        </div>
        <Link
          href="/auction/create"
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
        >
          {t('auction.profile.create')}
        </Link>
      </div>

      {loading && <p className="text-sm text-muted">{t('auction.draft.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <ul className="space-y-3">
        {drafts.map((d) => (
          <li key={d.id} className="flex gap-3 rounded-xl border border-[var(--border)] p-3">
            <div className="relative h-20 w-20 shrink-0 rounded-lg overflow-hidden bg-[var(--border)]">
              {d.coverImageUrl ? (
                <Image src={d.coverImageUrl} alt="" fill className="object-cover" sizes="80px" unoptimized />
              ) : (
                <span className="text-[10px] text-muted p-2">{t('auction.draft.noCover')}</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{d.title || t('auction.draft.untitled')}</p>
              <p className="text-xs text-muted mt-1">
                {new Date(d.updatedAt).toLocaleString(locale)} · {d.imageCount} {t('auction.draft.photos')} ·{' '}
                {STEP_LABELS[d.lastStep] ?? '—'} · {d.completionPercent}%
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/auction/create?draft=${d.id}`)}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  <Play className="h-3.5 w-3.5" />
                  {t('auction.draft.continue')}
                </button>
                <Link
                  href={`/auction/create?draft=${d.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {t('auction.draft.edit')}
                </Link>
                <button
                  type="button"
                  onClick={() => void duplicate(d.id)}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {t('auction.draft.duplicate')}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(d.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-xs font-medium text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('auction.draft.delete')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {!loading && drafts.length === 0 && (
        <p className="text-sm text-muted rounded-xl border border-dashed p-6 text-center">{t('auction.draft.empty')}</p>
      )}
    </div>
  )
}