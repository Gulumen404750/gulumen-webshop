'use client'

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'
import { AUCTION_TERMS_PATH } from '@/lib/auction-terms'

type AuctionTermsContextValue = {
  requestTermsAcceptance: () => Promise<boolean>
}

const AuctionTermsContext = createContext<AuctionTermsContextValue | null>(null)

export function AuctionTermsProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null)

  const requestTermsAcceptance = useCallback(() => {
    setChecked(false)
    setError('')
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  const finish = useCallback((accepted: boolean) => {
    setOpen(false)
    const resolve = resolverRef.current
    resolverRef.current = null
    resolve?.(accepted)
  }, [])

  async function submit() {
    if (!checked) {
      setError(t('auction.terms.mustCheck'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/me/auction/terms', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accept: true }),
      })
      if (!res.ok) {
        setError(t('auction.terms.saveFailed'))
        return
      }
      finish(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuctionTermsContext.Provider value={{ requestTermsAcceptance }}>
      {children}
      {open ? (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auction-terms-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl p-5 sm:p-6">
            <h2 id="auction-terms-title" className="font-heading text-lg font-bold text-foreground mb-2">
              {t('auction.terms.modalTitle')}
            </h2>
            <p className="text-sm text-muted mb-4">{t('auction.terms.modalLead')}</p>
            <div className="flex items-start gap-3 mb-4">
              <input
                id="auction-terms-accept"
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-[var(--border)] text-accent focus:ring-accent"
              />
              <label htmlFor="auction-terms-accept" className="text-sm text-foreground cursor-pointer">
                {t('register.auctionTermsCheckbox')}{' '}
                <Link
                  href={AUCTION_TERMS_PATH}
                  className="text-accent underline underline-offset-2"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('register.auctionTermsLink')}
                </Link>
                .
              </label>
            </div>
            {error ? (
              <p className="text-sm text-red-600 dark:text-red-400 mb-3" role="alert">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                className="flex-1 py-2.5 rounded-lg border border-[var(--border)] text-sm font-medium"
                disabled={busy}
                onClick={() => finish(false)}
              >
                {t('buttons.cancel')}
              </button>
              <button
                type="button"
                className="flex-1 py-2.5 rounded-lg bg-accent text-white text-sm font-semibold disabled:opacity-60"
                disabled={busy}
                onClick={() => void submit()}
              >
                {t('auction.terms.acceptBtn')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AuctionTermsContext.Provider>
  )
}

export function useAuctionTerms(): AuctionTermsContextValue {
  const ctx = useContext(AuctionTermsContext)
  if (!ctx) {
    throw new Error('useAuctionTerms must be used within AuctionTermsProvider')
  }
  return ctx
}

export function useAuctionTermsRetry() {
  const { requestTermsAcceptance } = useAuctionTerms()
  return useCallback(
    async (
      res: Response,
      data: { code?: string; error?: string },
      retry: () => void | Promise<void>
    ): Promise<boolean> => {
      const code = data.code ?? data.error
      if (res.status === 403 && code === 'auction_terms_required') {
        const ok = await requestTermsAcceptance()
        if (ok) await retry()
        return true
      }
      return false
    },
    [requestTermsAcceptance]
  )
}