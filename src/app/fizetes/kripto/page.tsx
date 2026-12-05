'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Loader2, QrCode } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { useDisplayMoney } from '@/hooks/useDisplayMoney'
import { CRYPTO_QUOTE_VALID_MINUTES } from '@/lib/crypto-payments/networks'

type CryptoStatusResponse = {
  orderId: string
  latest: {
    status: string
    priceAmountHuf: number
    payCurrency: string
    payAmount: string | null
    paymentUrl: string | null
    updatedAt: string
  } | null
}

export default function CryptoPaymentPage() {
  const { t, locale } = useLocale()
  const { money, formatEur, hufToEur } = useDisplayMoney()
  const search = useSearchParams()
  const orderId = search.get('order')?.trim() ?? ''
  const isDemo = search.get('demo') === '1'

  const [status, setStatus] = useState<CryptoStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!orderId) {
      setError('Hiányzó rendelés azonosító.')
      setLoading(false)
      return
    }
    try {
      const res = await fetch(`/api/coingate/status/${encodeURIComponent(orderId)}`, {
        credentials: 'include',
      })
      const data = (await res.json().catch(() => ({}))) as CryptoStatusResponse & { error?: string }
      if (!res.ok) {
        setError(data.error ?? 'Státusz lekérés sikertelen.')
        return
      }
      setStatus(data)
    } catch {
      setError('Hálózati hiba.')
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 12_000)
    return () => window.clearInterval(id)
  }, [refresh])

  const latest = status?.latest
  const fiatLines = useMemo(() => {
    if (!latest) return null
    const huf = latest.priceAmountHuf
    return {
      huf: money(huf),
      eur: formatEur(hufToEur(huf)),
    }
  }, [latest, money, formatEur, hufToEur])

  const paid = latest?.status === 'paid' || latest?.status === 'confirming'
  const externalUrl = latest?.paymentUrl && !isDemo ? latest.paymentUrl : null

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-heading text-2xl font-bold text-foreground mb-2">
        {locale === 'hu' ? 'Kriptovalutás fizetés' : 'Cryptocurrency payment'}
      </h1>
      {(isDemo || latest?.status === 'demo') && (
        <p className="text-sm text-amber-700 dark:text-amber-400 mb-4">{t('payment.cryptoPreviewBadge')}</p>
      )}
      <p className="text-xs text-muted mb-6">{t('payment.cryptoNoBrowserPaid')}</p>

      {loading && (
        <p className="flex items-center gap-2 text-muted">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          {locale === 'hu' ? 'Állapot betöltése…' : 'Loading status…'}
        </p>
      )}
      {error && (
        <p className="text-red-600 text-sm mb-4" role="alert">
          {error}
        </p>
      )}

      {latest && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-3">
          <p className="text-sm">
            <span className="text-muted">{locale === 'hu' ? 'Rendelés:' : 'Order:'}</span>{' '}
            <span className="font-mono text-xs">{orderId}</span>
          </p>
          {fiatLines && (
            <p className="text-sm">
              {t('payment.cryptoFiatDue', { amount: `${fiatLines.huf} (${fiatLines.eur})` })}
            </p>
          )}
          {latest.payAmount && (
            <p className="text-lg font-semibold tabular-nums">
              {latest.payAmount} {latest.payCurrency}
            </p>
          )}
          <p className="text-sm">
            {locale === 'hu' ? 'Állapot:' : 'Status:'}{' '}
            <span className="font-medium">{latest.status}</span>
          </p>
          <p className="text-xs text-muted">
            {t('payment.cryptoQuoteTtl', { minutes: String(CRYPTO_QUOTE_VALID_MINUTES) })}
          </p>

          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 w-full justify-center rounded-lg bg-accent text-accent-foreground px-4 py-3 text-sm font-semibold"
            >
              <QrCode className="w-4 h-4" aria-hidden />
              {locale === 'hu' ? 'CoinGate fizetés (QR / tárca)' : 'CoinGate checkout (QR / wallet)'}
            </a>
          )}

          {isDemo && (
            <p className="text-xs text-muted border-t border-[var(--border)] pt-3">
              {locale === 'hu'
                ? 'Demo mód: nincs valódi CoinGate megrendelés. Éles sandbox teszthez állítsd be a COINGATE_API_TOKEN-t és a CRYPTO_PAYMENTS_LIVE=true értéket elkülönített környezetben.'
                : 'Demo mode: no live CoinGate order. For sandbox testing set COINGATE_API_TOKEN and CRYPTO_PAYMENTS_LIVE=true in an isolated environment.'}
            </p>
          )}

          {paid && (
            <Link
              href={`/fizetes/siker?order=${encodeURIComponent(orderId)}`}
              className="block text-center text-sm text-accent font-medium hover:underline"
            >
              {locale === 'hu' ? 'Tovább a rendelés összefoglalóhoz' : 'Continue to order summary'}
            </Link>
          )}
        </div>
      )}

      <Link href="/fizetes" className="inline-block mt-8 text-sm text-muted hover:text-foreground">
        ← {t('payment.backToCart')}
      </Link>
    </div>
  )
}