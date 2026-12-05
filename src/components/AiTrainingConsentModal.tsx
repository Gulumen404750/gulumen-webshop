'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'
import { GulumenHomeLogoLink } from '@/components/GulumenHomeLogoLink'
import { GULUMEN_CHAT_LOGO_FALLBACK_SRC } from '@/lib/profile-avatars'

type Props = {
  open: boolean
  busy?: boolean
  onGrant: () => void
  onDecline: () => void
}

export function AiTrainingConsentModal({ open, busy, onGrant, onDecline }: Props) {
  const { t } = useLocale()
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    if (!open) {
      setExpanded(false)
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null

  const detailKeys = [
    'aiTrainingConsent.detailPurpose',
    'aiTrainingConsent.detailDataTypes',
    'aiTrainingConsent.detailPhotoStorage',
    'aiTrainingConsent.detailKnowledgeBase',
    'aiTrainingConsent.detailFutureModel',
    'aiTrainingConsent.detailRetention',
    'aiTrainingConsent.detailProcessors',
    'aiTrainingConsent.detailWithdraw',
    'aiTrainingConsent.detailLegal',
    'aiTrainingConsent.detailController',
  ] as const

  return (
    <div
      className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-training-consent-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-2xl opacity-100">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--card-bg)] px-5 py-3">
          <GulumenHomeLogoLink className="shrink-0 flex items-center gap-2 opacity-95">
            <Image src={GULUMEN_CHAT_LOGO_FALLBACK_SRC} alt="" width={36} height={36} className="rounded-lg" />
            <span className="font-heading font-bold text-sm text-foreground">Gulumen</span>
          </GulumenHomeLogoLink>
          <span className="text-[10px] uppercase tracking-wider text-muted font-medium">Gulumen AI</span>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-4">
          <h2 id="ai-training-consent-title" className="font-heading text-xl font-bold text-foreground leading-snug">
            {t('aiTrainingConsent.title')}
          </h2>
          <p className="text-sm text-muted leading-relaxed">{t('aiTrainingConsent.intro')}</p>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-sm font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            aria-expanded={expanded}
          >
            {expanded ? t('aiTrainingConsent.lessBtn') : t('aiTrainingConsent.moreBtn')}
          </button>

          {expanded && (
            <div className="rounded-xl border border-[var(--border)] bg-background/80 p-4 space-y-3 text-sm text-foreground leading-relaxed">
              {detailKeys.map((key) => (
                <p key={key}>{t(key)}</p>
              ))}
              <div className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
                <Link
                  href="/kapcsolat#telefonos-adatkezeles"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-600 dark:text-violet-400 underline underline-offset-2"
                >
                  {t('aiTrainingConsent.privacyPolicyLink')}
                </Link>
                <Link
                  href="/ai-tanitas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-600 dark:text-violet-400 underline underline-offset-2"
                >
                  {t('aiTrainingConsent.fullPolicyLink')}
                </Link>
              </div>
              <p className="text-xs text-muted">{t('aiTrainingConsent.draftLegalNotice')}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onGrant}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl font-heading font-semibold text-sm border-2 border-violet-600 bg-violet-600 text-white hover:bg-violet-700 hover:border-violet-700 disabled:opacity-50 transition-colors"
            >
              {t('aiTrainingConsent.acceptBtn')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onDecline}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl font-heading font-semibold text-sm border-2 border-violet-600/70 bg-[var(--card-bg)] text-foreground hover:bg-violet-500/10 disabled:opacity-50 transition-colors"
            >
              {t('aiTrainingConsent.declineBtn')}
            </button>
          </div>

          <p className="text-xs text-center text-muted leading-relaxed">{t('aiTrainingConsent.footerNote')}</p>
        </div>
      </div>
    </div>
  )
}