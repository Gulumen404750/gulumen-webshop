import { countryCodeFromHeaders, normalizeIp } from '@/lib/request-ip'

const LOOKUP_TIMEOUT_MS = 1200

/** Nem nyilvános címből nem becsülünk országot, és nem küldjük ki. */
export function isNonPublicIp(ip: string): boolean {
  const value = ip.trim().toLowerCase()
  if (!value || value === 'unknown' || value === 'localhost' || value === '::1') return true
  if (value.startsWith('127.') || value.startsWith('10.') || value.startsWith('192.168.')) return true
  if (value.startsWith('169.254.') || value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe80:')) {
    return true
  }
  const octets = value.split('.').map((part) => Number(part))
  if (octets.length === 4 && octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true
  return false
}

/**
 * Országkód egy nyilvános IP-ből. A cím nem kerül naplóba, sütibe vagy adatbázisba.
 * A válasz csak az ISO kód.
 */
export async function lookupPublicCountryCode(
  ip: string,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const normalized = normalizeIp(ip)
  if (isNonPublicIp(normalized)) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS)
  try {
    const res = await fetchImpl(`https://get.geojs.io/v1/ip/country/${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'text/plain', 'User-Agent': 'gulumen-webshop' },
    })
    if (!res.ok) return null
    const code = (await res.text()).trim().toUpperCase()
    if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return null
    return code
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function firstForwardedIp(get: (name: string) => string | null): string {
  const forwarded = get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]
    if (first?.trim()) return normalizeIp(first)
  }
  return normalizeIp(get('cf-connecting-ip') || get('x-real-ip') || '')
}

/** CDN országjelzés, ha van. Különben egyszeri országkód-lekérdezés, a nyers IP eldobásával. */
export async function countryCodeFromSignals(
  get: (name: string) => string | null,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const fromCdn = countryCodeFromHeaders(get)
  if (fromCdn) return fromCdn
  return lookupPublicCountryCode(firstForwardedIp(get), fetchImpl)
}
