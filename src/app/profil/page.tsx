'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useCatCoupon } from '@/context/CatCouponContext'
import { useLocale } from '@/context/LocaleContext'
import { PointsDisplay } from '@/components/PointsDisplay'
import { GoogleSignInButton } from '@/components/GoogleSignInButton'
import { PointsProgress } from '@/components/PointsProgress'
import { PointsGuide } from '@/components/PointsGuide'
import { PointHistoryTimeline } from '@/components/PointHistoryTimeline'
import { LoyaltyTierBadge } from '@/components/LoyaltyTierBadge'
import { ProductsPortalButton } from '@/components/ProductsPortalButton'
import { usePointWallet } from '@/hooks/usePointWallet'
import { applyStashedPointsRedeemOnce } from '@/lib/point-wallet-client'
import { RecaptchaNotice } from '@/components/RecaptchaNotice'
import { GiftPointClaimForm } from '@/components/GiftPointClaimForm'
import { ProfileAvatarPicker } from '@/components/ProfileAvatarPicker'
import { ProfileAiTrainingPrivacy } from '@/components/ProfileAiTrainingPrivacy'
import { localeNoticeText, type LocaleNotice } from '@/lib/locale-notice'

function NameProfileSection() {
  const { t } = useLocale()
  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<LocaleNotice | null>(null)
  const [savedMsg, setSavedMsg] = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch('/api/me/profile', { credentials: 'include' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error('load')
        const n = typeof data.user?.name === 'string' ? data.user.name.trim() : ''
        setName(n)
        setSavedName(n)
      })
      .catch(() => setError({ key: 'common.loadError' }))
      .finally(() => setLoading(false))
  }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSavedMsg(false)
    try {
      const res = await fetch('/api/me/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() || '' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError({ key: 'common.saveError' })
        return
      }
      const n = typeof data.user?.name === 'string' ? data.user.name.trim() : ''
      setName(n)
      setSavedName(n)
      setSavedMsg(true)
    } catch {
      setError({ key: 'common.saveError' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return null

  return (
    <div className="mb-6">
      <form
        onSubmit={save}
        className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-3"
      >
        <div>
          <label htmlFor="profile-name" className="block text-sm font-medium text-foreground mb-1">
            {t('profile.nameLabel')}{' '}
            <span className="text-muted font-normal">({t('register.optionalLabel')})</span>
          </label>
          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setSavedMsg(false)
            }}
            placeholder={t('profile.namePlaceholder')}
            maxLength={80}
            disabled={saving}
            className="w-full max-w-xs px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground disabled:opacity-60"
            autoComplete="given-name"
          />
          <p className="mt-1.5 text-xs text-muted leading-relaxed">{t('profile.nameHint')}</p>
        </div>
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {localeNoticeText(t, error)}
          </p>
        )}
        {savedMsg && (
          <p className="text-sm text-green-700 dark:text-green-400" role="status">
            {t('profile.nameSaved')}
          </p>
        )}
        <button
          type="submit"
          disabled={saving || name.trim() === savedName}
          className="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
        >
          {saving ? t('profile.nameSaving') : t('profile.nameSave')}
        </button>
      </form>
    </div>
  )
}

function BirthDateProfileSection() {
  const { t } = useLocale()
  const [birthDate, setBirthDate] = useState('')
  const [birthDateLocked, setBirthDateLocked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<LocaleNotice | null>(null)

  useEffect(() => {
    setLoading(true)
    fetch('/api/me/profile', { credentials: 'include' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error('load')
        const saved =
          typeof data.user?.birthDate === 'string' && data.user.birthDate.trim()
            ? data.user.birthDate.trim()
            : ''
        setBirthDate(saved)
        setBirthDateLocked(Boolean(saved))
      })
      .catch(() => setError({ key: 'common.loadError' }))
      .finally(() => setLoading(false))
  }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (birthDateLocked) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/me/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birthDate: birthDate.trim() || null }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError({ key: 'common.saveError' })
        return
      }
      const saved =
        typeof data.user?.birthDate === 'string' && data.user.birthDate.trim()
          ? data.user.birthDate.trim()
          : ''
      setBirthDate(saved)
      setBirthDateLocked(Boolean(saved))
      // Mentés után a mező és minden tájékoztató szöveg eltűnik a profilról.
    } catch {
      setError({ key: 'common.saveError' })
    } finally {
      setSaving(false)
    }
  }

  // Mentett születési dátum után a teljes szekció eltűnik.
  if (loading || birthDateLocked) return null

  return (
    <div className="mb-6 space-y-4">
      <form
        onSubmit={save}
        className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-3"
      >
        <div>
          <label htmlFor="profile-birthDate" className="block text-sm font-medium text-foreground mb-1">
            {t('profile.birthDateLabel')}{' '}
            <span className="text-muted font-normal">({t('register.optionalLabel')})</span>
          </label>
          <input
            id="profile-birthDate"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            disabled={loading || saving}
            className="w-full max-w-xs px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground disabled:opacity-60"
            autoComplete="bday"
          />
          <p className="mt-1.5 text-xs text-muted leading-relaxed">{t('profile.birthDateHint')}</p>
        </div>
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {localeNoticeText(t, error)}
          </p>
        )}
        <button
          type="submit"
          disabled={loading || saving || !birthDate.trim()}
          className="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
        >
          {saving ? t('profile.birthDateSaving') : t('profile.birthDateSave')}
        </button>
      </form>
    </div>
  )
}

export default function ProfilePage() {
  const { t } = useLocale()
  const { isLoggedIn, userId, login, loginWithGoogle, logout, authChecked } = useAuth()
  const { registrationStatus } = useCatCoupon()
  const { refresh: refreshWallet } = usePointWallet(isLoggedIn)
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState<LocaleNotice | null>(null)
  const [authError, setAuthError] = useState<LocaleNotice | null>(null)

  // Mindig a legfrissebb pontszám – fizetés utáni pending levonás azonnal
  useEffect(() => {
    if (!isLoggedIn) return
    void applyStashedPointsRedeemOnce()
    void refreshWallet()
  }, [isLoggedIn, refreshWallet])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('authError') || params.get('error')
    if (!code) return
    const keyMap: Record<string, string> = {
      db_not_configured: 'profile.authErrorDbNotConfigured',
      db_unreachable: 'profile.authErrorDbUnreachable',
      user_create_failed: 'profile.authErrorUserCreateFailed',
      google_email_missing: 'profile.authErrorGoogleEmailMissing',
      google: 'profile.authErrorOAuthProvider',
      AccessDenied: 'profile.authErrorAccessDenied',
      Configuration: 'profile.authErrorConfiguration',
      OAuthSignin: 'profile.authErrorConfiguration',
      OAuthCallback: 'profile.authErrorConfiguration',
      OAuthAccountNotLinked: 'profile.authErrorOAuthAccountNotLinked',
      account_locked: 'profile.authErrorAccountLocked',
    }
    const key = keyMap[code] ?? 'profile.authErrorDefault'
    setAuthError({
      key,
      detail: code === 'google' || code.startsWith('OAuth') ? code : undefined,
    })
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)
    if (!email.trim()) return
    const result = await login(email.trim(), password)
    if (result.ok) {
      const params = new URLSearchParams(window.location.search)
      const nextRaw = params.get('next')
      const next =
        nextRaw && nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/'
      router.push(next)
    } else if (result.error === 'account_locked') {
      setLoginError({ key: 'profile.authErrorAccountLocked' })
    } else {
      setLoginError({ key: 'profile.loginFailed' })
    }
  }

  /** Meglévő fiók: azonnali Google belépés, hozzájárulás / kupon nélkül. */
  const handleGoogleLogin = async () => {
    const params = new URLSearchParams(
      typeof window !== 'undefined' ? window.location.search : ''
    )
    const nextRaw = params.get('next')
    const nextPath =
      nextRaw && nextRaw.startsWith('/') && !nextRaw.startsWith('//')
        ? nextRaw
        : '/profil'
    await loginWithGoogle({
      callbackUrl:
        typeof window !== 'undefined'
          ? `${window.location.origin}${nextPath}`
          : nextPath,
    })
  }

  // Ha már be van jelentkezve és van ?next=, irányítsuk oda (pl. e-mail CTA).
  useEffect(() => {
    if (!authChecked || !isLoggedIn) return
    const params = new URLSearchParams(window.location.search)
    const nextRaw = params.get('next')
    if (!nextRaw || !nextRaw.startsWith('/') || nextRaw.startsWith('//')) return
    router.replace(nextRaw)
  }, [authChecked, isLoggedIn, router])

  if (isLoggedIn) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl font-bold text-foreground">{t('profile.title')}</h1>
            <p className="text-muted mt-2 break-all">{t('profile.loggedInAs')} {userId}</p>
          </div>
          <ProductsPortalButton />
        </div>
        {userId && <LoyaltyTierBadge email={userId} className="mb-6" />}
        <NameProfileSection />
        <ProfileAvatarPicker />
        <BirthDateProfileSection />
        <ProfileAiTrainingPrivacy />
        <div className="mb-6 flex flex-wrap gap-3">
          <Link
            href="/profil/rendelesek"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-foreground font-medium hover:border-accent/50 transition-colors"
          >
            {t('orders.title')}
          </Link>
          <Link
            href="/profil/aukcio"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-foreground font-medium hover:border-accent/50 transition-colors"
          >
            Aukciós fiók
          </Link>
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2 mb-6">
          <PointsDisplay />
          <PointsProgress />
        </div>
        <GiftPointClaimForm className="mb-6" />
        <PointsGuide className="mb-6" />
        <PointHistoryTimeline className="mb-6" />
        {registrationStatus === 'claimed' && (
          <p className="text-sm text-accent mb-4">{t('profile.registrationCouponActive')}</p>
        )}
        {registrationStatus === 'used' && (
          <p className="text-sm text-muted mb-4">{t('profile.registrationCouponUsed')}</p>
        )}
        <button
          type="button"
          onClick={async () => {
            await logout()
            router.push('/')
          }}
          className="px-4 py-2 bg-accent text-white font-medium rounded-lg hover:opacity-90"
        >
          {t('buttons.logout')}
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-heading text-2xl font-bold text-foreground mb-2">{t('profile.loginTitle')}</h1>
      <p className="text-muted mb-6">{t('profile.loginRequired')}</p>
      {authError && (
        <p className="mb-4 p-3 rounded-lg border border-red-300/50 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300 text-sm" role="alert">
          {localeNoticeText(t, authError)}
        </p>
      )}
      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">
            {t('profile.email')}
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
            placeholder={t('common.emailPlaceholder')}
            required
            autoComplete="email"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1">
            {t('profile.password')}
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
            placeholder="••••••••"
            autoComplete="current-password"
          />
        </div>
        {loginError && (
          <p className="text-red-600 text-sm">{localeNoticeText(t, loginError)}</p>
        )}
        <p className="text-sm">
          <a href="/elfelejtett-jelszo" className="text-accent hover:underline">
            Elfelejtett jelszó
          </a>
        </p>
        <button
          type="submit"
          className="w-full py-3 px-4 bg-accent text-white font-heading font-semibold rounded-lg hover:opacity-90 transition-opacity"
        >
          {t('profile.loginCta')}
        </button>
        <RecaptchaNotice />
        <div className="relative my-4">
          <span className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-[var(--border)]" />
          </span>
          <span className="relative flex justify-center text-xs uppercase text-muted">
            {t('profile.or')}
          </span>
        </div>
        <GoogleSignInButton
          label={t('profile.loginWithGoogle')}
          onClick={handleGoogleLogin}
        />
      </form>
      <p className="mt-6 text-sm text-muted">
        {t('profile.noAccount')}{' '}
        <Link
          href={
            typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('next')
              ? `/regisztracio?next=${encodeURIComponent(
                  new URLSearchParams(window.location.search).get('next') || ''
                )}`
              : '/regisztracio'
          }
          className="text-accent font-medium hover:underline"
        >
          {t('profile.registerLink')}
        </Link>
      </p>
    </div>
  )
}
