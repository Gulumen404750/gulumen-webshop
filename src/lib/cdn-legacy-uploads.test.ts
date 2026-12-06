import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanCdnUrl, legacyUploadPathToCdnUrl, shouldMapLegacyUploadsToCdn } from '@/lib/cdn'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('legacy /uploads → CDN', () => {
  it('maps in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('BUNNY_STORAGE_PATH', 'products')
    expect(shouldMapLegacyUploadsToCdn()).toBe(true)
    expect(legacyUploadPathToCdnUrl('/uploads/auction-abc.webp')).toBe(
      'https://gulumen.b-cdn.net/products/auction-abc.webp'
    )
    expect(cleanCdnUrl('/uploads/auction-abc.webp')).toBe(
      'https://gulumen.b-cdn.net/products/auction-abc.webp'
    )
  })

  it('leaves local path in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(shouldMapLegacyUploadsToCdn()).toBe(false)
    expect(cleanCdnUrl('/uploads/auction-abc.webp')).toBe('/uploads/auction-abc.webp')
  })

  it('can disable via env', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('LEGACY_UPLOADS_TO_CDN', 'false')
    expect(shouldMapLegacyUploadsToCdn()).toBe(false)
  })
})