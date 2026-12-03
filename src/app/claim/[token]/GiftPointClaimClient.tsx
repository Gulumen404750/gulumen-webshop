'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useLocale } from '@/context/LocaleContext'
import { useDisplayMoney } from '@/hooks/useDisplayMoney'
import { intlLocaleFor } from '@/lib/display-money'
import { GiftPointClaimForm } from '@/components/GiftPointClaimForm'
import { GIFT_POINT_VALIDITY_DAYS } from '@/lib/gamification/constants'

type PreviewKind = 'loading' | 'gift_points' | 'coupon' | 'coupon_error' | 'none'

type Preview = {
  kind: PreviewKind
  status?: string
  points: number | null
  validityDays: number
  couponErrorCode?: string
}

function loginNextPath(token: string): string {
  const path = `/claim/${encodeURIComponent(token)}`
  return `/profil?next=${encodeURIComponent(path)}`
}

export function GiftPointClaimClient({ token }: { token: string }) {
  const { t, locale } = useLocale()
  const { copy } = useDisplayMoney()
  const router = useRouter()
  const { isLoggedIn, authChecked } = useAuth()
  const [preview, setPreview] = useState<Preview>({
    kind: 'loading',
    points: null,
    validityDays: GIFT_POINT_VALIDITY_DAYS,
  })

  useEffect(() => {
    let cancelled = false
    fetch(`/api/codes/preview?code=${encodeURIComponent(token)}`, { credentials: 'include' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}))
        if (cancelled) return

        const needsLogin =
          (data.kind === 'coupon_error' && data.code === 'coupon_login_required') ||
          (data.kind === 'coupon' && data.requiresLogin === true)
        if (needsLogin) {
          if (!authChecked) return
          if (!isLoggedIn) {
            router.replace(loginNextPath(token))
            return
          }
        }

        if (data.kind === 'coupon') {
          setPreview({
            kind: 'coupon',
            points: null,
            validityDays: GIFT_POINT_VALIDITY_DAYS,
          })
          return
        }

        if (data.kind === 'coupon_error') {
          setPreview({
            kind: 'coupon_error',
            points: null,
            validityDays: GIFT_POINT_VALIDITY_DAYS,
            couponErrorCode: typeof data.code === 'string' ? data.code : undefined,
          })
          return
        }

        if (data.kind === 'gift_points') {
          setPreview({
            kind: 'gift_points',
            status: typeof data.status === 'string' ? data.status : 'not_found',
            points: typeof data.points === 'number' ? data.points : null,
            validityDays:
              typeof data.validityDays === 'number' ? data.validityDays : GIFT_POINT_VALIDITY_DAYS,
          })
          return
        }

        setPreview({
          kind: 'none',
          points: null,
          validityDays: GIFT_POINT_VALIDITY_DAYS,
        })
      })
      .catch(() => {
        if (!cancelled) {
          setPreview({ kind: 'none', points: null, validityDays: GIFT_POINT_VALIDITY_DAYS })
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, authChecked, isLoggedIn, router])

  const pointsLabel =
    preview.points != null
      ? `${preview.points.toLocaleString(intlLocaleFor(locale))} ${t('gamification.pointsUnit')}`
      : null

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-foreground">{t('giftClaim.pageTitle')}</h1>
        <p className="text-muted mt-2">
          {t('giftClaim.pageHint', { days: preview.validityDays, ...copy })}
        </p>
      </div>

      {preview.kind === 'loading' && (
        <p className="text-sm text-muted">{t('giftClaim.submitting')}</p>
      )}

      {preview.kind === 'gift_points' &&
        preview.status !== 'available' &&
        preview.status !== 'used' && (
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            {preview.status === 'not_found' && t('giftClaim.previewNotFound')}
            {preview.status === 'inactive' && t('giftClaim.previewInactive')}
            {preview.status === 'expired' && t('giftClaim.previewExpired')}
            {preview.status === 'not_yet_valid' && t('giftClaim.previewNotYet')}
          </div>
        )}

      {preview.kind === 'coupon_error' && preview.couponErrorCode !== 'coupon_login_required' && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          {preview.couponErrorCode === 'coupon_expired' && t('giftClaim.errorCouponExpired')}
          {preview.couponErrorCode === 'coupon_inactive' && t('giftClaim.errorCouponInactive')}
          {preview.couponErrorCode === 'coupon_used' && t('giftClaim.errorCouponUsed')}
          {preview.couponErrorCode === 'coupon_already_claimed' &&
            t('giftClaim.errorCouponAlreadyClaimed')}
          {preview.couponErrorCode === 'coupon_not_owned' && t('giftClaim.errorCouponWrongUser')}
          {!preview.couponErrorCode && t('giftClaim.previewNotFound')}
          {preview.couponErrorCode &&
            ![
              'coupon_expired',
              'coupon_inactive',
              'coupon_used',
              'coupon_already_claimed',
              'coupon_not_owned',
            ].includes(preview.couponErrorCode) &&
            t('giftClaim.previewNotFound')}
        </div>
      )}

      {preview.kind === 'none' && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          {t('giftClaim.previewNotFound')}
        </div>
      )}

      {pointsLabel && preview.kind === 'gift_points' && preview.status === 'available' && (
        <p className="text-lg font-semibold text-foreground">
          {t('giftClaim.previewAvailable', { points: preview.points ?? 0 })}
        </p>
      )}

      {authChecked && (
        <GiftPointClaimForm
          initialToken={token}
          hideTokenInput
          autoRedeemWhenLoggedIn
        />
      )}

      {isLoggedIn && preview.kind === 'gift_points' && preview.status === 'used' && (
        <p className="text-sm text-muted">{t('giftClaim.previewUsed')}</p>
      )}
    </div>
  )
}