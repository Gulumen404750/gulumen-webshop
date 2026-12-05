import { readEnv } from '@/lib/bootstrap-auth-env'

/** CoinGate API token (sandbox vagy éles). Soha ne commitold. */
export function getCoingateApiToken(): string | undefined {
  return readEnv('COINGATE_API_TOKEN')
}

/** Alapértelmezett: sandbox (`true`). */
export function isCoingateSandbox(): boolean {
  const raw = readEnv('COINGATE_SANDBOX')
  if (raw === undefined) return true
  return raw.toLowerCase() === 'true' || raw === '1'
}

export function getCoingateApiBaseUrl(): string {
  return isCoingateSandbox()
    ? 'https://api-sandbox.coingate.com/v2'
    : 'https://api.coingate.com/v2'
}

/** Webhook / callback titkosítás – a CoinGate `token` mező ellenőrzéséhez (külön a PAYMENTS_WEBHOOK_SECRET-től). */
export function getCoingateWebhookSecret(): string | undefined {
  return readEnv('COINGATE_WEBHOOK_SECRET')
}

/**
 * BTC opcionális: volatilitás és lassabb kisösszegű elszámolás miatt alapból ki van kapcsolva.
 * Csak `COINGATE_ENABLE_BTC=true` esetén engedélyezett.
 */
export function isCoingateBtcEnabled(): boolean {
  return readEnv('COINGATE_ENABLE_BTC') === 'true'
}

/** USDT: opcionális – jogi / merchant beállítások után. */
export function isCoingateUsdtEnabled(): boolean {
  return readEnv('COINGATE_ENABLE_USDT') === 'true'
}

export function isCoingateConfigured(): boolean {
  return Boolean(getCoingateApiToken())
}