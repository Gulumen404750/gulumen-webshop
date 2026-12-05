import { describe, expect, it } from 'vitest'
import { isVisionFetchableUrl, toVisionAccessibleImageUrl } from '@/lib/vision-image-urls'

describe('vision-image-urls', () => {
  it('rejects blob and data urls', () => {
    expect(isVisionFetchableUrl('blob:http://localhost/x')).toBe(false)
    expect(toVisionAccessibleImageUrl('blob:http://x')).toBeNull()
  })

  it('absolutizes relative cdn paths', () => {
    const abs = toVisionAccessibleImageUrl('/media/auction/x.webp')
    expect(abs).toMatch(/^https?:\/\//)
    expect(abs).toContain('/media/auction/x.webp')
  })

  it('keeps https urls', () => {
    const url = 'https://cdn.example.com/a.jpg'
    expect(toVisionAccessibleImageUrl(url)).toBe(url)
  })
})