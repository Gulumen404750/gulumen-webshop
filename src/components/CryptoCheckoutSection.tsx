'use client'

import { useMemo } from 'react'
import type { CryptoPayCurrency } from '@/lib/coingate/assets'
import type { CryptoNetworkId } from '@/lib/crypto-payments/networks'
import { networkOptionsForCurrency } from '@/lib/crypto-payments/networks'
import { useLocale } from '@/context/LocaleContext'

export function CryptoCheckoutSection({
  selected,
  onSelect,
  payCurrency,
  onPayCurrencyChange,
  networkId,
  onNetworkChange,
  allowedCurrencies,
  disabled,
  fiatLabel,
  quoteValidMinutes,
}: {
  selected: boolean
  onSelect: (on: boolean) => void
  payCurrency: CryptoPayCurrency
  onPayCurrencyChange: (c: CryptoPayCurrency) => void
  networkId: CryptoNetworkId
  onNetworkChange: (id: CryptoNetworkId) => void
  allowedCurrencies: readonly CryptoPayCurrency[]
  disabled?: boolean
  fiatLabel: string
  quoteValidMinutes: number
}) {
  const { t, locale } = useLocale()
  const networks = useMemo(() => networkOptionsForCurrency(payCurrency), [payCurrency])

  const activeNetwork = networks.find((n) => n.id === networkId) ?? networks[0]

  return (
    <fieldset className="mt-4 border-t border-[var(--border)] pt-4" disabled={disabled}>
      <legend className="sr-only">{t('payment.cryptoTitle')}</legend>
      <label
        className={`flex items-start gap-3 rounded-xl border px-3 py-3 transition-colors ${
          selected
            ? 'border-accent bg-accent/5'
            : 'border-[var(--border)] bg-background/60 hover:border-accent/40'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input
          type="radio"
          name="checkout-payment-crypto"
          value="crypto"
          checked={selected}
          onChange={() => onSelect(true)}
          className="mt-1 w-4 h-4 text-accent focus:ring-accent"
        />
        <span className="min-w-0 flex-1">
          <span className="text-sm font-semibold text-foreground">{t('payment.cryptoTitle')}</span>
          <span className="mt-1 block text-xs text-muted leading-snug">{t('payment.cryptoHint')}</span>
        </span>
      </label>

      {selected && (
        <div className="mt-3 space-y-3 pl-7">
          <p className="text-xs text-muted">
            {t('payment.cryptoFiatDue', { amount: fiatLabel })}
          </p>
          <div>
            <label className="text-xs font-medium text-foreground" htmlFor="crypto-currency">
              {t('payment.cryptoAsset')}
            </label>
            <select
              id="crypto-currency"
              value={payCurrency}
              onChange={(e) => {
                const next = e.target.value as CryptoPayCurrency
                onPayCurrencyChange(next)
                const opts = networkOptionsForCurrency(next)
                if (opts[0]) onNetworkChange(opts[0].id)
              }}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm"
            >
              {allowedCurrencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          {networks.length > 1 && (
            <div>
              <label className="text-xs font-medium text-foreground" htmlFor="crypto-network">
                {t('payment.cryptoNetwork')}
              </label>
              <select
                id="crypto-network"
                value={activeNetwork?.id ?? networkId}
                onChange={(e) => onNetworkChange(e.target.value as CryptoNetworkId)}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm"
              >
                {networks.map((n) => (
                  <option key={n.id} value={n.id}>
                    {locale === 'hu' ? n.labelHu : n.labelEn}
                  </option>
                ))}
              </select>
            </div>
          )}
          {activeNetwork && (
            <p className="text-xs text-muted">
              {locale === 'hu' ? activeNetwork.typicalFeeHintHu : activeNetwork.typicalFeeHintEn}
            </p>
          )}
          <p className="text-xs text-muted">
            {t('payment.cryptoQuoteTtl', { minutes: String(quoteValidMinutes) })}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400">{t('payment.cryptoNoBrowserPaid')}</p>
        </div>
      )}
    </fieldset>
  )
}