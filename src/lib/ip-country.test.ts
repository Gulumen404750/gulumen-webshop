import { describe, expect, it, vi } from 'vitest'
import { countryCodeFromSignals, isNonPublicIp, lookupPublicCountryCode } from './ip-country'

describe('isNonPublicIp', () => {
  it('rejects loopback and private ranges', () => {
    expect(isNonPublicIp('127.0.0.1')).toBe(true)
    expect(isNonPublicIp('10.1.2.3')).toBe(true)
    expect(isNonPublicIp('192.168.1.8')).toBe(true)
    expect(isNonPublicIp('172.16.0.4')).toBe(true)
    expect(isNonPublicIp('8.8.8.8')).toBe(false)
  })
})

describe('countryCodeFromSignals', () => {
  it('uses the CDN country header and does not call the lookup', async () => {
    const fetchImpl = vi.fn()
    const country = await countryCodeFromSignals(
      (name) => (name === 'cf-ipcountry' ? 'RO' : name === 'x-forwarded-for' ? '8.8.8.8' : null),
      fetchImpl as unknown as typeof fetch
    )
    expect(country).toBe('RO')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reads a country code from the public IP when no CDN header exists', async () => {
    const fetchImpl = vi.fn(async () => new Response('de\n', { status: 200 }))
    const country = await countryCodeFromSignals(
      (name) => (name === 'x-forwarded-for' ? '91.64.0.1' : null),
      fetchImpl as unknown as typeof fetch
    )
    expect(country).toBe('DE')
    expect(fetchImpl).toHaveBeenCalledOnce()
    const calls = fetchImpl.mock.calls as unknown as unknown[][]
    const url = String(calls[0]?.[0])
    expect(url).toContain('91.64.0.1')
    expect(url).not.toContain('country_name')
  })

  it('does not send a private address', async () => {
    const fetchImpl = vi.fn()
    const country = await lookupPublicCountryCode('127.0.0.1', fetchImpl as unknown as typeof fetch)
    expect(country).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})
