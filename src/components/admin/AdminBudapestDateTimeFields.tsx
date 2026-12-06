'use client'

import { useEffect, useState } from 'react'
import {
  BUDAPEST_TIMEZONE_LABEL,
  budapestFieldsToUtcIso,
  utcIsoToBudapestFields,
} from '@/lib/budapest-datetime'

type Props = {
  idPrefix: string
  label: string
  valueIso: string | null | undefined
  onChangeIso: (iso: string | null) => void
  onFieldError?: (message: string | null) => void
  disabled?: boolean
}

export function AdminBudapestDateTimeFields({
  idPrefix,
  label,
  valueIso,
  onChangeIso,
  onFieldError,
  disabled,
}: Props) {
  const [date, setDate] = useState('')
  const [hour, setHour] = useState('00')
  const [minute, setMinute] = useState('00')

  useEffect(() => {
    const fields = utcIsoToBudapestFields(valueIso)
    if (fields) {
      setDate(fields.date)
      setHour(fields.hour)
      setMinute(fields.minute)
    } else {
      setDate('')
      setHour('00')
      setMinute('00')
    }
  }, [valueIso])

  const sync = (nextDate: string, nextHour: string, nextMinute: string) => {
    if (!nextDate.trim()) {
      onChangeIso(null)
      onFieldError?.(null)
      return
    }
    const parsed = budapestFieldsToUtcIso(nextDate, nextHour, nextMinute)
    if (!parsed.ok) {
      onFieldError?.(parsed.error)
      return
    }
    onFieldError?.(null)
    onChangeIso(parsed.iso)
  }

  return (
    <fieldset className="space-y-1" disabled={disabled}>
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <p className="text-xs text-muted mb-1">Helyi idő: {BUDAPEST_TIMEZONE_LABEL}</p>
      <div className="flex flex-wrap gap-2 items-center">
        <input
          id={`${idPrefix}-date`}
          type="date"
          value={date}
          onChange={(e) => {
            const v = e.target.value
            setDate(v)
            sync(v, hour, minute)
          }}
          className="rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
        />
        <label className="sr-only" htmlFor={`${idPrefix}-hour`}>
          Óra
        </label>
        <input
          id={`${idPrefix}-hour`}
          type="number"
          min={0}
          max={23}
          step={1}
          value={Number.parseInt(hour, 10)}
          onChange={(e) => {
            const n = e.target.value === '' ? 0 : Number.parseInt(e.target.value, 10)
            const h = Number.isFinite(n) ? Math.min(23, Math.max(0, n)) : 0
            const hs = String(h).padStart(2, '0')
            setHour(hs)
            sync(date, hs, minute)
          }}
          className="w-16 rounded-lg border border-[var(--border)] bg-background px-2 py-2 text-foreground text-center"
          aria-label="Óra"
        />
        <span className="text-muted">:</span>
        <label className="sr-only" htmlFor={`${idPrefix}-minute`}>
          Perc
        </label>
        <input
          id={`${idPrefix}-minute`}
          type="number"
          min={0}
          max={59}
          step={1}
          value={Number.parseInt(minute, 10)}
          onChange={(e) => {
            const n = e.target.value === '' ? 0 : Number.parseInt(e.target.value, 10)
            const m = Number.isFinite(n) ? Math.min(59, Math.max(0, n)) : 0
            const ms = String(m).padStart(2, '0')
            setMinute(ms)
            sync(date, hour, ms)
          }}
          className="w-16 rounded-lg border border-[var(--border)] bg-background px-2 py-2 text-foreground text-center"
          aria-label="Perc"
        />
      </div>
    </fieldset>
  )
}