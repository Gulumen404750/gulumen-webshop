'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

const LEGAL_EMAIL = process.env.NEXT_PUBLIC_LEGAL_EMAIL || 'postmaster@gulumen.com'

export default function AiTanitasPolicyPage() {
  const { t } = useLocale()

  const sections = [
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
    <div className="min-h-[60vh] bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <p className="text-xs uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-4">
          {t('aiTrainingConsent.draftLegalNotice')}
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-foreground mb-6">
          {t('pages.aiTrainingTitle')}
        </h1>
        <p className="text-sm text-muted mb-8 leading-relaxed">{t('pages.aiTrainingIntro')}</p>
        <div className="prose-legal space-y-5 text-sm sm:text-base leading-relaxed text-foreground">
          {sections.map((key) => (
            <p key={key}>{t(key)}</p>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 text-sm">
          <Link href="/kapcsolat#telefonos-adatkezeles" className="text-violet-600 underline">
            {t('aiTrainingConsent.privacyPolicyLink')}
          </Link>
          <Link href="/profil" className="text-violet-600 underline">
            {t('profile.aiTraining.sectionTitle')}
          </Link>
          <a href={`mailto:${LEGAL_EMAIL}`} className="text-violet-600 underline">
            {LEGAL_EMAIL}
          </a>
        </div>
      </div>
    </div>
  )
}