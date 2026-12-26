/**
 * Kliens IP kinyerése proxy fejlécekből (x-forwarded-for, x-real-ip, cf-connecting-ip).
 * Edge-kompatibilis (middleware + Node).
 */

export function normalizeIp(raw: string): string {
  let ip = raw.trim()
  if (!ip) return ''

  if (ip.startsWith('[') && ip.includes(']')) {
    const end = ip.indexOf(']')
    const inner = ip.slice(1, end)
    const rest = ip.slice(end + 1)
    ip = rest.startsWith(':') ? inner : inner
  } else if ((ip.match(/:/g) || []).length === 1 && /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.replace(/:\d+$/, '')
  }

  if (ip.toLowerCase().startsWith('::ffff:')) {
    ip = ip.slice(7)
  }

  return ip.trim().toLowerCase()
}

function firstForwardedHop(forwarded: string): string {
  return normalizeIp(forwarded.split(',')[0] || '')
}

function lastForwardedHop(forwarded: string): string {
  const parts = forwarded.split(',').map((p) => normalizeIp(p)).filter(Boolean)
  return parts[parts.length - 1] || ''
}

/**
 * Railway / Cloudflare: a platform által beállított fejléc az irányadó.
 * Ha TRUSTED_PROXY_HOPS=1 (alap Railway), az X-Forwarded-For utolsó, proxy által
 * hozzáadott hopja számít, nem a kliens által hamisítható első elem.
 */
export function getClientIp(request: Request): string {
  const cf = request.headers.get('cf-connecting-ip')
  if (cf) {
    const ip = normalizeIp(cf)
    if (ip) return ip
  }

  const realIp = request.headers.get('x-real-ip')
  if (realIp) {
    const ip = normalizeIp(realIp)
    if (ip) return ip
  }

  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? '1')
    const ip = hops > 0 ? lastForwardedHop(forwarded) : firstForwardedHop(forwarded)
    if (ip) return ip
  }

  return 'unknown'
}

/** ISO 3166-1 alpha-2 a CDN / edge geo headerből. XX/T1 (Cloudflare unknown/tor) kihagyva. A nyers IP nem kell hozzá. */
export function countryCodeFromHeaders(get: (name: string) => string | null): string | null {
  const raw =
    get('cf-ipcountry') ||
    get('x-vercel-ip-country') ||
    get('x-country-code') ||
    get('cloudfront-viewer-country') ||
    ''
  const code = raw.trim().toUpperCase()
  if (!code || code === 'XX' || code === 'T1' || !/^[A-Z]{2}$/.test(code)) return null
  return code
}

export function getRequestCountryCode(request: Request): string | null {
  return countryCodeFromHeaders((name) => request.headers.get(name))
}

export function getUserAgent(request: Request): string {
  return request.headers.get('user-agent')?.trim() || ''
}
