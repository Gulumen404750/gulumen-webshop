'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useVisitorDisplayCurrency } from '@/context/DisplayCurrencyContext'
import { useLocale } from '@/context/LocaleContext'
import {
  visitorCountryCodes,
  type AuctionDisplayCurrency,
  type AuctionDisplayCurrencyChoice,
} from '@/lib/auction-display-currency'
import { intlLocaleFor } from '@/lib/display-money'
import { localeForVisitorCountry, localeFromLanguageTags } from '@/lib/visitor-locale'

const CHOICES: AuctionDisplayCurrencyChoice[] = ['auto', 'HUF', 'EUR', 'RON']

function choiceLabel(
  choice: AuctionDisplayCurrencyChoice,
  t: (key: string) => string
): string {
  if (choice === 'auto') return t('common.currencyAuto')
  if (choice === 'HUF') return t('common.currencyHuf')
  if (choice === 'EUR') return t('common.currencyEur')
  return t('common.currencyRon')
}

function currencySymbol(display: AuctionDisplayCurrency): string {
  if (display === 'HUF') return 'Ft'
  if (display === 'EUR') return '€'
  return 'lei'
}

/** Közös pénznem- és országválasztó a webshop és az aukció fejlécében. */
export function VisitorCurrencyMenu({ className = '' }: { className?: string }) {
  const { t, locale, localeMode, setAutoLocale } = useLocale()
  const { displayCurrency, choice, setChoice, savedCountry, setSavedCountry, detectedCountry, ready } =
    useVisitorDisplayCurrency()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const regionNames = new Intl.DisplayNames([intlLocaleFor(locale)], { type: 'region' })
  const countries = visitorCountryCodes()
  const estimatedCountry = savedCountry ? null : detectedCountry
  const estimatedLabel = estimatedCountry
    ? t('common.currencyCountryDetected', {
        country: regionNames.of(estimatedCountry) ?? estimatedCountry,
      })
    : null

  function onCountryChange(value: string) {
    const code = value || null
    setSavedCountry(code)
    if (localeMode === 'manual') return
    const fromCountry = localeForVisitorCountry(code || detectedCountry)
    const tags =
      typeof navigator !== 'undefined' && navigator.languages?.length
        ? navigator.languages
        : []
    setAutoLocale(fromCountry ?? localeFromLanguageTags(tags))
  }

  return (
    <div className={`relative ${className}`} ref={rootRef}>
      <button
        type="button"
        className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium text-foreground hover:bg-[var(--border)] border border-[var(--border)]"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={estimatedLabel ? `${t('common.currency')}: ${estimatedLabel}` : t('common.currency')}
        title={estimatedLabel ?? undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{currencySymbol(displayCurrency)}</span>
        {choice === 'auto' ? (
          <span className="text-[10px] uppercase tracking-wide text-muted">
            {savedCountry || estimatedCountry || 'Auto'}
          </span>
        ) : null}
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-1 w-64 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3 shadow-lg"
        >
          {estimatedLabel ? (
            <p className="mb-2 text-sm font-medium text-foreground">{estimatedLabel}</p>
          ) : null}
          <label className="block text-xs font-medium text-muted">
            {t('common.currency')}
            <select
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1.5 text-sm text-foreground"
              value={choice}
              disabled={!ready}
              onChange={(event) => setChoice(event.target.value as AuctionDisplayCurrencyChoice)}
            >
              {CHOICES.map((item) => (
                <option key={item} value={item}>
                  {choiceLabel(item, t)}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs font-medium text-muted">
            {t('common.currencyCountry')}
            <select
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1.5 text-sm text-foreground"
              value={savedCountry ?? ''}
              onChange={(event) => onCountryChange(event.target.value)}
            >
              <option value="">{estimatedLabel ?? t('common.currencyCountryAuto')}</option>
              {countries.map((code) => (
                <option key={code} value={code}>
                  {regionNames.of(code) ?? code}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}
