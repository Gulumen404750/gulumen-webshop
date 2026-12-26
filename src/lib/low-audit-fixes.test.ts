import { describe, expect, it } from 'vitest'
import { safeInternalPath } from '@/lib/safe-internal-path'
import { isWebpBuffer } from '@/lib/webp-magic'
import { parseAuctionBulkCsv } from '@/lib/auction-bulk-import'
import { voiceGreetingForLocale, VOICE_GREETING_HU } from '@/lib/chat-speech'
import { sourcingMachineKeyAuthorized } from '@/lib/sourcing-machine-auth'
import { hashClientIp } from '@/lib/chat-log'

describe('low audit fixes', () => {
  it('AL-01: rejects open redirects and protocol-relative next paths', () => {
    expect(safeInternalPath('/profil', '/')).toBe('/profil')
    expect(safeInternalPath('https://evil.example', '/')).toBe('/')
    expect(safeInternalPath('//evil.example', '/')).toBe('/')
    expect(safeInternalPath('/\\evil.example', '/')).toBe('/')
    expect(safeInternalPath('/%2f%2fevil.example', '/')).toBe('/')
  })

  it('AL-05: client WebP must have a RIFF/WEBP header', () => {
    const webp = Buffer.from('RIFF....WEBP', 'ascii')
    expect(isWebpBuffer(webp)).toBe(true)
    expect(isWebpBuffer(Buffer.from('<html>not-an-image</html>'))).toBe(false)
  })

  it('AL-06: chat IP hash uses the trusted client IP helper', () => {
    const req = new Request('http://localhost/api/chat', {
      headers: { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '1.1.1.1, 203.0.113.9' },
    })
    expect(hashClientIp(req)).toHaveLength(64)
  })

  it('AL-22: dedicated sourcing machine key wins over ADMIN_API_KEY', () => {
    const prevMachine = process.env.SOURCING_MACHINE_KEY
    const prevAdmin = process.env.ADMIN_API_KEY
    process.env.SOURCING_MACHINE_KEY = 'machine-secret-16'
    process.env.ADMIN_API_KEY = 'admin-secret-16xx'
    const ok = sourcingMachineKeyAuthorized(
      new Request('http://localhost', { headers: { 'x-admin-key': 'machine-secret-16' } })
    )
    const adminOnly = sourcingMachineKeyAuthorized(
      new Request('http://localhost', { headers: { 'x-admin-key': 'admin-secret-16xx' } })
    )
    process.env.SOURCING_MACHINE_KEY = prevMachine
    process.env.ADMIN_API_KEY = prevAdmin
    expect(ok).toBe(true)
    expect(adminOnly).toBe(false)
  })

  it('AL-31: auction bulk CSV keeps commas inside quoted descriptions', () => {
    const rows = parseAuctionBulkCsv(
      'title,description,startPriceHuf,durationDays,category\nTáska,"kék, bőr",2500,7,taska'
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.description).toBe('kék, bőr')
    expect(rows[0]?.startPriceHuf).toBe(2500)
  })

  it('AL-37: voice greeting follows the UI locale', () => {
    expect(voiceGreetingForLocale('hu')).toBe(VOICE_GREETING_HU)
    expect(voiceGreetingForLocale('en')).toMatch(/Hello/)
    expect(voiceGreetingForLocale('de')).toMatch(/Hallo/)
    expect(voiceGreetingForLocale('ro')).toMatch(/Salut/)
  })
})
