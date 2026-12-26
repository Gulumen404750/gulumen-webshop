/**
 * Google Authenticator TOTP (otplib) – secret, URI, QR, ellenőrzés.
 */

import { generate, generateSecret, generateURI, verify } from 'otplib'
import QRCode from 'qrcode'

export const TOTP_ISSUER = 'Gulumen'
export const TOTP_LABEL = 'admin'
/** ±1 TOTP periódus (30 mp) – óraeltérés / késleltetés. */
const EPOCH_TOLERANCE_SEC = 30

export function generateTotpSecret(): string {
  return generateSecret({ length: 20 })
}

export function buildTotpAuthUrl(secret: string): string {
  return generateURI({
    issuer: TOTP_ISSUER,
    label: TOTP_LABEL,
    secret,
  })
}

export async function totpQrDataUrl(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 240,
  })
}

export function normalizeTotpCode(code: unknown): string | null {
  if (typeof code !== 'string') return null
  const digits = code.replace(/\s+/g, '').trim()
  if (!/^\d{6}$/.test(digits)) return null
  return digits
}

export async function verifyTotpCode(secret: string, token: string): Promise<boolean> {
  const result = await verifyTotpCodeDetailed(secret, token)
  return result.valid
}

export async function verifyTotpCodeDetailed(
  secret: string,
  token: string
): Promise<{ valid: boolean; step: number | null }> {
  const result = await verify({
    secret,
    token,
    epochTolerance: EPOCH_TOLERANCE_SEC,
  })
  if (result.valid !== true) return { valid: false, step: null }
  const extra = result as { epoch?: number; delta?: number }
  const epoch = typeof extra.epoch === 'number' ? extra.epoch : Math.floor(Date.now() / 1000)
  const delta = typeof extra.delta === 'number' ? extra.delta : 0
  return { valid: true, step: Math.floor(epoch / 30) + delta }
}

export async function generateTotpCode(secret: string): Promise<string> {
  return generate({ secret })
}
