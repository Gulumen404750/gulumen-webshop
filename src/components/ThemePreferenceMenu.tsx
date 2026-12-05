'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { useTheme } from '@/context/ThemeContext'
import type { ThemePreference } from '@/lib/theme'

type Props = {
  /** Mobil hamburger: három sor. Asztali fejléc: ikon + lenyíló menü. */
  variant: 'list' | 'popover'
  className?: string
  onChosen?: () => void
}

const OPTIONS: { value: ThemePreference; icon: typeof Sun; labelKey: string }[] = [
  { value: 'light', icon: Sun, labelKey: 'themeChooser.light' },
  { value: 'dark', icon: Moon, labelKey: 'themeChooser.dark' },
  { value: 'system', icon: Monitor, labelKey: 'themeChooser.system' },
]

export function ThemePreferenceMenu({ variant, className = '', onChosen }: Props) {
  const { t } = useLocale()
  const { preference, setPreference } = useTheme()

  if (variant === 'list') {
    return (
      <ul className={`flex flex-col gap-1 ${className}`} role="list">
        {OPTIONS.map(({ value, icon: Icon, labelKey }) => {
          const active = preference === value
          return (
            <li key={value}>
              <button
                type="button"
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-accent/10 text-accent border border-accent/30'
                    : 'text-foreground hover:bg-[var(--border)] border border-transparent'
                }`}
                onClick={() => {
                  setPreference(value)
                  onChosen?.()
                }}
                aria-pressed={active}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden />
                <span>{t(labelKey)}</span>
                {active && (
                  <span className="ml-auto text-xs font-semibold uppercase tracking-wide text-accent">
                    ✓
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return <ThemePreferencePopover className={className} onChosen={onChosen} />
}

function ThemePreferencePopover({ className, onChosen }: { className?: string; onChosen?: () => void }) {
  const { t } = useLocale()
  const { preference, dark, setPreference } = useTheme()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const TriggerIcon =
    preference === 'system' ? Monitor : dark ? Sun : Moon

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-[var(--border)] shrink-0"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={t('themeChooser.title')}
      >
        <TriggerIcon className="w-5 h-5" aria-hidden />
      </button>
      {open && (
        <ul
          id={menuId}
          role="menu"
          className="absolute right-0 mt-1 py-1 min-w-[11rem] rounded-xl border border-[var(--border)] bg-[var(--card-bg)] shadow-lg z-[320]"
        >
          {OPTIONS.map(({ value, icon: Icon, labelKey }) => {
            const active = preference === value
            return (
              <li key={value} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left hover:bg-[var(--border)] ${
                    active ? 'text-accent font-semibold' : 'text-foreground'
                  }`}
                  onClick={() => {
                    setPreference(value)
                    setOpen(false)
                    onChosen?.()
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden />
                  {t(labelKey)}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}