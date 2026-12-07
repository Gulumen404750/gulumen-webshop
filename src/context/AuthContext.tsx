'use client'

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { clearGoogleAuthPending, saveGoogleAuthPending } from '@/lib/google-auth-pending'
import { markRegistrationConsent } from '@/lib/registration-consent'
import { runLogoutCleanup } from '@/lib/logout-cleanup'
import { getCanonicalAppOrigin } from '@/lib/app-url'
import { getRecaptchaToken } from '@/lib/recaptcha-browser'
import { RECAPTCHA_ACTIONS } from '@/lib/recaptcha-constants'

export type GoogleAuthOptions = {
  /** Új regisztráció: ÁSZF / adatkezelés elfogadva a Google indítás előtt */
  acceptPrivacy?: boolean
  /** Új regisztráció: opcionális 10% kupon + ajánlat e-mailek */
  acceptOffers?: boolean
  acceptAuctionTerms?: boolean
  auctionEmailOutbid?: boolean
  auctionEmailEndingFavorite?: boolean
  callbackUrl?: string
}

type AuthContextValue = {
  userId: string | null
  isLoggedIn: boolean
  /** Session ellenőrzés kész (ne töröljünk wishlistet hydration közben). */
  authChecked: boolean
  /** Google első belépés ebben a sessionben (új fiók). Meglévő usernél mindig false. */
  isNewUser: boolean
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>
  loginWithGoogle: (options?: GoogleAuthOptions) => Promise<void>
  register: (
    email: string,
    password: string,
    name?: string,
    acceptOffers?: boolean,
    birthDate?: string | null,
    auctionPrefs?: {
      acceptAuctionTerms?: boolean
      auctionEmailOutbid?: boolean
      auctionEmailEndingFavorite?: boolean
    }
  ) => Promise<{ ok: boolean; error?: string; email?: string }>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [isNewUser, setIsNewUser] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    setMounted(true)
    fetch('/api/auth/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.email) {
          setUserId(data.user.email.trim().toLowerCase())
          setIsNewUser(data.isNewUser === true)
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const captchaToken = await getRecaptchaToken(RECAPTCHA_ACTIONS.login)
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email: email.trim(),
        password,
        ...(captchaToken ? { captchaToken } : {}),
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.user?.email) {
      const normalized = data.user.email.trim().toLowerCase()
      setUserId(normalized)
      setIsNewUser(false)
      return { ok: true }
    }
    if (res.status === 429 && data.locked) {
      return { ok: false, error: 'account_locked' }
    }
    return { ok: false, error: 'login_failed' }
  }, [])

  const register = useCallback(async (
    email: string,
    password: string,
    name?: string,
    acceptOffers?: boolean,
    birthDate?: string | null,
    auctionPrefs?: {
      acceptAuctionTerms?: boolean
      auctionEmailOutbid?: boolean
      auctionEmailEndingFavorite?: boolean
    }
  ) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        name: name?.trim() || undefined,
        acceptOffers: acceptOffers === true,
        ...(birthDate ? { birthDate } : {}),
        acceptAuctionTerms: auctionPrefs?.acceptAuctionTerms === true,
        auctionEmailOutbid: auctionPrefs?.auctionEmailOutbid === true,
        auctionEmailEndingFavorite: auctionPrefs?.auctionEmailEndingFavorite === true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.user?.email) {
      const normalized = data.user.email.trim().toLowerCase()
      setUserId(normalized)
      setIsNewUser(false)
      markRegistrationConsent(normalized, acceptOffers === true)
      return { ok: true, email: normalized }
    }
    if (res.status === 409) {
      return { ok: false, error: 'email_taken' }
    }
    return { ok: false, error: 'register_failed' }
  }, [])

  const loginWithGoogle = useCallback(async (options?: GoogleAuthOptions) => {
    const pageOrigin = typeof window !== 'undefined' ? window.location.origin : ''
    const canonical = getCanonicalAppOrigin()
    // Same-origin relatív path: a CSRF cookie és a form POST ugyanarra a hostora menjen.
    // Csak akkor használunk abszolút kanonikus URL-t, ha a lap origin eltér (pl. apex → www).
    const authBase = canonical && pageOrigin && pageOrigin !== canonical ? canonical : ''
    const callback =
      options?.callbackUrl ??
      `${pageOrigin || canonical || ''}/profil`

    // Meglévő fiók belépés: ne vigyünk át régi kupon-pendinget.
    // Új regisztráció: mentsük a hozzájárulásokat OAuth előtt.
    if (
      options?.acceptPrivacy === true ||
      options?.acceptOffers === true ||
      options?.acceptAuctionTerms === true ||
      options?.auctionEmailOutbid === true ||
      options?.auctionEmailEndingFavorite === true
    ) {
      saveGoogleAuthPending({
        acceptPrivacy: options.acceptPrivacy === true,
        acceptOffers: options.acceptOffers === true,
        acceptAuctionTerms: options.acceptAuctionTerms === true,
        auctionEmailOutbid: options.auctionEmailOutbid === true,
        auctionEmailEndingFavorite: options.auctionEmailEndingFavorite === true,
      })
    } else {
      clearGoogleAuthPending()
    }

    try {
      const csrfRes = await fetch(`${authBase}/api/auth/csrf`, { credentials: 'include' })
      if (!csrfRes.ok) throw new Error(`CSRF ${csrfRes.status}`)
      const { csrfToken } = (await csrfRes.json()) as { csrfToken?: string }
      if (!csrfToken) throw new Error('CSRF token missing')

      const form = document.createElement('form')
      form.method = 'POST'
      form.action = `${authBase}/api/auth/signin/google`
      form.style.display = 'none'

      const csrfInput = document.createElement('input')
      csrfInput.type = 'hidden'
      csrfInput.name = 'csrfToken'
      csrfInput.value = csrfToken
      form.appendChild(csrfInput)

      const cbInput = document.createElement('input')
      cbInput.type = 'hidden'
      cbInput.name = 'callbackUrl'
      cbInput.value = callback
      form.appendChild(cbInput)

      document.body.appendChild(form)
      form.submit()
    } catch (err) {
      console.error('[auth] Google sign-in start failed', err)
      const errorBase = authBase || pageOrigin || canonical
      window.location.href = `${errorBase}/profil?authError=google`
    }
  }, [])

  const logout = useCallback(async () => {
    runLogoutCleanup()
    setUserId(null)
    setIsNewUser(false)
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    const base = getCanonicalAppOrigin() || (typeof window !== 'undefined' ? window.location.origin : '')
    window.location.href = `${base}/api/auth/signout?callbackUrl=${encodeURIComponent(base + '/')}`
  }, [])

  const value: AuthContextValue = {
    userId: mounted ? userId : null,
    isLoggedIn: !!userId,
    authChecked: mounted && authChecked,
    isNewUser: mounted ? isNewUser : false,
    login,
    loginWithGoogle,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
