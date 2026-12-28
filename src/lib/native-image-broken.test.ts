import { describe, expect, it } from 'vitest'
import { nativeImageAlreadyBroken } from './native-image-broken'

function fakeImg(
  partial: Partial<HTMLImageElement> & { srcAttr?: string; srcsetAttr?: string }
): HTMLImageElement {
  return {
    complete: partial.complete ?? false,
    naturalWidth: partial.naturalWidth ?? 0,
    currentSrc: partial.currentSrc ?? '',
    getAttribute: (name: string) => {
      if (name === 'src') return partial.srcAttr ?? null
      if (name === 'srcset') return partial.srcsetAttr ?? null
      return null
    },
  } as HTMLImageElement
}

describe('nativeImageAlreadyBroken', () => {
  it('detects a completed image that never got pixels', () => {
    expect(
      nativeImageAlreadyBroken(
        fakeImg({
          complete: true,
          naturalWidth: 0,
          srcAttr: 'https://gulumen.b-cdn.net/x.webp',
          srcsetAttr: 'https://gulumen.b-cdn.net/x-w400.webp 400w',
        })
      )
    ).toBe(true)
  })

  it('leaves a still-loading or successfully loaded image alone', () => {
    expect(
      nativeImageAlreadyBroken(fakeImg({ complete: false, naturalWidth: 0, srcAttr: '/a.webp' }))
    ).toBe(false)
    expect(
      nativeImageAlreadyBroken(fakeImg({ complete: true, naturalWidth: 800, srcAttr: '/a.webp' }))
    ).toBe(false)
    expect(nativeImageAlreadyBroken(null)).toBe(false)
  })
})
