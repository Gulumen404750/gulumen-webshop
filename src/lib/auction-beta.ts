/**
 * Nyilvános aukciós béta – nyilvános piactér, szimulált fizetés, tesztadat-jelölés.
 * Éles: AUCTION_PUBLIC_BETA=true (tulajdonosi engedély 2026-12-05).
 */

import { readEnv } from '@/lib/bootstrap-auth-env'

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = readEnv(name)?.trim().toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'yes') return true
  if (raw === 'false' || raw === '0' || raw === 'no') return false
  return defaultValue
}

/** Nyilvános béta: teljes aukciós piactér minden látogatónak (Coming Soon nélkül). */
export function isAuctionPublicBetaEnabled(): boolean {
  return envBool('AUCTION_PUBLIC_BETA', false)
}

/** Béta üzem – szimulált fizetés, tesztadat, nincs éles aukciós/kripto kifizetés. */
export function isAuctionBetaMode(): boolean {
  return isAuctionPublicBetaEnabled() || envBool('AUCTION_BETA_MODE', false)
}

/** Új aukciós rekordok jelölése tesztadatként (béta alatt). */
export function shouldMarkAuctionRecordsAsBetaTest(): boolean {
  return isAuctionBetaMode()
}

/** Valódi Stripe / kártya aukciós checkout tiltva béta alatt. */
export function isRealAuctionPaymentAllowed(): boolean {
  if (isAuctionBetaMode()) return false
  return envBool('AUCTION_LIVE_PAYMENTS', false)
}

/** Szimulált fizetés engedélyezett (béta alapértelmezett: igen). */
export function isAuctionSimulatedPaymentAllowed(): boolean {
  if (isAuctionBetaMode()) return true
  return envBool('AUCTION_SIMULATED_PAYMENTS', false)
}

export function getAuctionBetaResetConfirmPhrase(): string | null {
  const p = readEnv('AUCTION_BETA_RESET_CONFIRM_PHRASE')?.trim()
  return p && p.length >= 8 ? p : null
}