import { describe, expect, it } from 'vitest'
import {
  filterVisionInputImageRefs,
  isVisionFetchableUrl,
  toVisionAccessibleImageUrl,
  uploadsPathnameFromImageRef,
} from '@/lib/vision-image-urls'

describe('vision-image-urls', () => {
  it('rejects blob and data urls', () => {
    expect(isVisionFetchableUrl('blob:http://localhost/x')).toBe(false)
    expect(toVisionAccessibleImageUrl('blob:http://x')).toBeNull()
    expect(filterVisionInputImageRefs(['blob:http://x'])).toEqual([])
  })

  it('absolutizes relative cdn paths', () => {
    const abs = toVisionAccessibleImageUrl('/media/auction/x.webp')
    expect(abs).toMatch(/^https?:\/\//)
    expect(abs).toContain('/media/auction/x.webp')
  })

  it('keeps allowed https urls', () => {
    const url = 'https://gulumen.b-cdn.net/a.jpg'
    expect(toVisionAccessibleImageUrl(url)).toBe(url)
    expect(isVisionFetchableUrl(url)).toBe(true)
  })

  it('rejects arbitrary external hosts and private targets', () => {
    expect(isVisionFetchableUrl('https://cdn.example.com/a.jpg')).toBe(false)
    expect(isVisionFetchableUrl('https://127.0.0.1/secret')).toBe(false)
    expect(filterVisionInputImageRefs(['https://evil.example/x.png'])).toEqual([])
  })

  it('parses uploads path from relative and absolute app urls', () => {
    expect(uploadsPathnameFromImageRef('/uploads/a.webp')).toBe('/uploads/a.webp')
    expect(uploadsPathnameFromImageRef('https://www.gulumen.com/uploads/a.webp')).toBe('/uploads/a.webp')
  })
})
