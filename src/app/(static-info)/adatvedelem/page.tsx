'use client'

import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'
import { privacyNotice, PRIVACY_PLACEHOLDERS, type PrivacyFacts } from '@/lib/privacy-notice'

/** Ugyanaz a nyilvános e-mail, mint a Kapcsolat és az ÁSZF oldalon. */
const PUBLISHED_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() ||
  process.env.NEXT_PUBLIC_LEGAL_EMAIL?.trim() ||
  'postmaster@gulumen.com'

/** Az ÁSZF tartalék telefonszáma helyőrző, nem közzétett ügyfélszám. */
const ASZF_PHONE_PLACEHOLDER = '+36301234567'

function facts(): PrivacyFacts {
  const configuredPhone = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || ''
  const phone =
    configuredPhone && configuredPhone.replace(/\s/g, '') !== ASZF_PHONE_PLACEHOLDER
      ? configuredPhone
      : PRIVACY_PLACEHOLDERS.phone
  return {
    controllerName: process.env.NEXT_PUBLIC_LEGAL_NAME?.trim() || PRIVACY_PLACEHOLDERS.controllerName,
    address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || PRIVACY_PLACEHOLDERS.address,
    taxId: PRIVACY_PLACEHOLDERS.taxId,
    email: PUBLISHED_EMAIL,
    phone,
  }
}

export default function PrivacyPage() {
  const { locale, t } = useLocale()
  const notice = privacyNotice(locale, facts())

  return (
    <div className="min-h-[60vh] bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-foreground mb-4">
          {notice.title}
        </h1>
        <p className="mb-8 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
          {notice.draft}
        </p>
        <div className="space-y-8 text-foreground text-sm sm:text-base leading-relaxed">
          {notice.sections.map((section) => (
            <section key={section.id} id={section.id} className="space-y-3">
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-foreground">
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 48)} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
          <p>
            <Link href="/kapcsolat#telefonos-adatkezeles" className="text-accent hover:underline">
              {t('callUs.recordingNoticeLink')}
            </Link>
            {' · '}
            <Link href="/aszf" className="text-accent hover:underline">
              {t('nav.aszf')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
