import { describe, expect, it } from 'vitest'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'

function flatten(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = []
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flatten(v as Record<string, unknown>, path))
    } else {
      keys.push(path)
    }
  }
  return keys
}

function auctionKeys(dict: Record<string, unknown>) {
  return flatten((dict.auction ?? {}) as Record<string, unknown>, 'auction')
}

describe('auction i18n parity', () => {
  it('hu/en/de/ro auction keys match', () => {
    const base = auctionKeys(hu as Record<string, unknown>).sort()
    for (const [name, dict] of [
      ['en', en],
      ['de', de],
      ['ro', ro],
    ] as const) {
      const keys = auctionKeys(dict as Record<string, unknown>).sort()
      expect(keys, name).toEqual(base)
    }
  })
})