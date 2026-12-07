import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction conversation listing context wiring', () => {
  const messaging = readFileSync(join(process.cwd(), 'src/lib/auction-direct-messaging.ts'), 'utf-8')
  const route = readFileSync(join(process.cwd(), 'src/app/api/me/auction/conversations/route.ts'), 'utf-8')

  it('stores listing context when opening chat from a listing', () => {
    expect(messaging).toContain('contextListingId')
    expect(messaging).toContain('contextListingTitle')
    expect(route).toContain('contextListingId')
  })
})