import { describe, expect, it } from 'vitest'
import {
  isCredentialedBunnyStorageUrl,
  sanitizeColorImagesMedia,
  sanitizeMediaUrl,
  sanitizeProductMediaFields,
  stripAccessKeyFromUrl,
  urlContainsAccessKeyQuery,
} from '@/lib/sanitize-media-url'

describe('sanitizeMediaUrl', () => {
  it('strips AccessKey query param (case-insensitive)', () => {
    const url =
      'https://gulumen.b-cdn.net/products/a.webp?AccessKey=secret-key&width=800'
    expect(sanitizeMediaUrl(url)).toBe('https://gulumen.b-cdn.net/products/a.webp?width=800')
    expect(urlContainsAccessKeyQuery(url)).toBe(true)
    expect(stripAccessKeyFromUrl(url)).not.toMatch(/accesskey/i)
  })

  it('preserves clean b-cdn.net URLs without secrets', () => {
    const clean = 'https://gulumen.b-cdn.net/products/rolltop.webp'
    expect(sanitizeMediaUrl(clean)).toBe(clean)
    expect(sanitizeMediaUrl(clean, 'persist')).toBe(clean)
  })

  it('preserves local paths and strips AccessKey from relative URLs', () => {
    expect(sanitizeMediaUrl('/models/foo.glb')).toBe('/models/foo.glb')
    expect(sanitizeMediaUrl('/img/x.png?accesskey=abc')).toBe('/img/x.png')
  })

  it('detects credentialed Bunny Storage URLs', () => {
    const storage =
      'https://storage.bunnycdn.com/gulumen/products/x.webp?AccessKey=deadbeef'
    expect(isCredentialedBunnyStorageUrl(storage)).toBe(true)
    expect(sanitizeMediaUrl(storage, 'persist')).not.toContain('AccessKey')
    expect(sanitizeMediaUrl(storage, 'persist')).not.toMatch(/accesskey=/i)
  })
})

describe('sanitizeColorImagesMedia', () => {
  it('sanitizes nested variant image arrays', () => {
    const input = [
      {
        id: 'red',
        name: 'Piros',
        hex: '#c41e3a',
        images: [
          'https://gulumen.b-cdn.net/red.webp?AccessKey=leak',
          '/img/local.png',
        ],
      },
    ]
    const out = sanitizeColorImagesMedia(input, 'public') as typeof input
    expect(out[0].images[0]).toBe('https://gulumen.b-cdn.net/red.webp')
    expect(out[0].images[1]).toBe('/img/local.png')
  })

  it('sanitizes record-shaped colorImages', () => {
    const out = sanitizeColorImagesMedia(
      { red: ['https://gulumen.b-cdn.net/a.webp?accesskey=x'] },
      'public'
    ) as Record<string, string[]>
    expect(out.red[0]).toBe('https://gulumen.b-cdn.net/a.webp')
  })
})

describe('sanitizeProductMediaFields', () => {
  it('sanitizes all media fields together', () => {
    const result = sanitizeProductMediaFields(
      {
        image: 'https://gulumen.b-cdn.net/main.webp?AccessKey=1',
        images: ['https://gulumen.b-cdn.net/g.webp?AccessKey=2'],
        images360: [],
        modelUrl: '/models/a.glb?AccessKey=3',
      },
      'public'
    )
    expect(result.image).not.toMatch(/accesskey/i)
    expect(result.images?.[0]).toBe('https://gulumen.b-cdn.net/g.webp')
    expect(result.modelUrl).toBe('/models/a.glb')
  })
})