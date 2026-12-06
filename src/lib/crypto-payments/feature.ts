import { readEnv } from '@/lib/bootstrap-auth-env'
import { isCoingateConfigured, isCoingateSandbox } from '@/lib/coingate/config'

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = readEnv(name)?.trim().toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'yes') return true
  if (raw === 'false' || raw === '0' || raw === 'no') return false
  return defaultValue
}

/** Élesben alapból rejtett checkout UI; előnézet envvel vagy tulajdonosi sessionnel. */
export function isCryptoCheckoutPreviewEnabled(): boolean {
  if (process.env.NODE_ENV !== 'production') {
    return envBool('CRYPTO_CHECKOUT_PREVIEW', true)
  }
  return envBool('CRYPTO_CHECKOUT_PREVIEW', false)
}

/** Valódi CoinGate create + webhook feldolgozás (sandbox vagy éles token). */
export function isCryptoPaymentsLiveEnabled(): boolean {
  return envBool('CRYPTO_PAYMENTS_LIVE', false)
}

/** Demo mód: UI + sandbox szimuláció API token nélkül (soha nem állít fizetettre). */
export function isCryptoDemoModeEnabled(): boolean {
  if (isCryptoPaymentsLiveEnabled()) return false
  return envBool('CRYPTO_DEMO_MODE', process.env.NODE_ENV !== 'production')
}

export function canShowCryptoCheckoutUi(opts?: { ownerPreviewSession?: boolean }): boolean {
  if (isCryptoCheckoutPreviewEnabled()) return true
  if (opts?.ownerPreviewSession && envBool('CRYPTO_OWNER_SESSION_PREVIEW', true)) return true
  return false
}

export type CryptoCheckoutPreviewScope = 'hidden' | 'public_preview' | 'owner_preview' | 'live'

function resolveCryptoCheckoutPreviewScope(opts?: {
  ownerPreviewSession?: boolean
  visible: boolean
  live: boolean
}): CryptoCheckoutPreviewScope {
  if (!opts?.visible) return 'hidden'
  if (opts.live) return 'live'
  if (isCryptoCheckoutPreviewEnabled()) return 'public_preview'
  if (opts.ownerPreviewSession && envBool('CRYPTO_OWNER_SESSION_PREVIEW', true)) {
    return 'owner_preview'
  }
  return 'hidden'
}

export function canCreateLiveCryptoPayment(): boolean {
  return isCryptoPaymentsLiveEnabled() && isCoingateConfigured()
}

export function getCryptoPaymentsPublicSnapshot(opts?: { ownerPreviewSession?: boolean }) {
  const visible = canShowCryptoCheckoutUi(opts)
  const live = canCreateLiveCryptoPayment()
  const demo = visible && !live && isCryptoDemoModeEnabled()
  const previewScope = resolveCryptoCheckoutPreviewScope({
    ownerPreviewSession: opts?.ownerPreviewSession,
    visible,
    live,
  })
  return {
    visible,
    live,
    demo,
    previewScope,
    sandbox: isCoingateSandbox(),
    configured: isCoingateConfigured(),
  }
}