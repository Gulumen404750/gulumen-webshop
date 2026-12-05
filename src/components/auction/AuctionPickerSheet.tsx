'use client'

import { useEffect, type ReactNode } from 'react'
import { X, Search } from 'lucide-react'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { useLocale } from '@/context/LocaleContext'

type AuctionPickerSheetProps = {
  open: boolean
  title: string
  onClose: () => void
  search?: string
  onSearchChange?: (value: string) => void
  children: ReactNode
}

export function AuctionPickerSheet({
  open,
  title,
  onClose,
  search,
  onSearchChange,
  children,
}: AuctionPickerSheetProps) {
  const { t } = useLocale()
  useBodyScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
  <div className="fixed inset-0 z-[85] flex flex-col sm:items-center sm:justify-center sm:p-4">
    <button
      type="button"
      className="absolute inset-0 bg-black/65"
      aria-label={t('auction.listing.closePicker')}
      onClick={onClose}
    />
    <div
      className="relative mt-auto flex max-h-[min(92dvh,640px)] w-full flex-col rounded-t-2xl border border-violet-500/20 bg-white shadow-xl dark:bg-[#0c1222] sm:mt-0 sm:max-w-lg sm:rounded-2xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auction-picker-title"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
        <h2 id="auction-picker-title" className="font-semibold text-base">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 hover:bg-[var(--border)]/60"
          aria-label={t('auction.listing.closePicker')}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      {onSearchChange && (
        <div className="px-4 py-2 border-b border-[var(--border)]">
          <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2 text-sm">
            <Search className="h-4 w-4 text-muted shrink-0" aria-hidden />
            <input
              className="w-full bg-transparent outline-none"
              placeholder={t('auction.listing.search')}
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-2 py-2 overscroll-contain">{children}</div>
    </div>
  </div>
  )
}

export function PickerRowButton({
  active,
  onClick,
  children,
}: {
  active?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
        active ? 'bg-violet-600/15 font-semibold text-violet-700 dark:text-violet-300' : 'hover:bg-[var(--border)]/50'
      }`}
    >
      {children}
    </button>
  )
}