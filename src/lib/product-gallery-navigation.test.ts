import { describe, expect, it } from 'vitest'
import { gallerySwipeDirection, nextGallerySelection } from './product-gallery-navigation'

describe('3D + still gallery navigation', () => {
  it('visits model and every still, including the first; wraps in both directions', () => {
    expect(nextGallerySelection('model', 1, 4, true)).toBe(0)
    expect(nextGallerySelection(0, 1, 4, true)).toBe(1)
    expect(nextGallerySelection(3, 1, 4, true)).toBe('model')
    expect(nextGallerySelection('model', -1, 4, true)).toBe(3)
    expect(nextGallerySelection(0, -1, 4, true)).toBe('model')
  })
  it('cycles stills only when model is missing/failed, and clamps a changed color list', () => {
    expect(nextGallerySelection(3, 1, 4, false)).toBe(0)
    expect(nextGallerySelection(0, -1, 4, false)).toBe(3)
    expect(nextGallerySelection(10, -1, 2, false)).toBe(0)
    expect(nextGallerySelection(0, 1, 0, false)).toBeNull()
  })
  it('accepts dominant horizontal swipe, rejects short, vertical or diagonal scroll', () => {
    expect(gallerySwipeDirection(-80,15)).toBe(1)
    expect(gallerySwipeDirection(80,-10)).toBe(-1)
    expect(gallerySwipeDirection(20,0)).toBeNull()
    expect(gallerySwipeDirection(60,70)).toBeNull()
    expect(gallerySwipeDirection(60,55)).toBeNull()
  })
})
