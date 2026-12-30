import { describe, expect, it } from 'vitest'
import {
  getAvailableColorVariants,
  getGalleryImagesForColor,
  shouldShowStorefrontColorPicker,
  type ColorVariant,
} from '@/lib/filamentColors'

describe('shouldShowStorefrontColorPicker', () => {
  it('hides picker for products without color variants', () => {
    expect(shouldShowStorefrontColorPicker(null, false)).toBe(false)
    expect(shouldShowStorefrontColorPicker([], false)).toBe(false)
  })

  it('hides picker when only one imaged color exists (egyszínű)', () => {
    const variants: ColorVariant[] = [
      { id: 'white', name: 'Fehér', hex: '#ffffff', images: ['/a.jpg'], isBase: true },
    ]
    expect(shouldShowStorefrontColorPicker(variants, false)).toBe(false)
  })

  it('shows picker when at least two imaged colors exist', () => {
    const variants: ColorVariant[] = [
      { id: 'white', name: 'Fehér', hex: '#ffffff', images: ['/a.jpg'], isBase: true },
      { id: 'black', name: 'Fekete', hex: '#111111', images: ['/b.jpg'] },
    ]
    expect(shouldShowStorefrontColorPicker(variants, false)).toBe(true)
    expect(getAvailableColorVariants(variants, false)).toHaveLength(2)
  })
})

describe('getGalleryImagesForColor', () => {
  it('keeps the four photographed angles in their original order for the selected color only', () => {
    const mint = ['/mint-1.jpg', '/mint-2.jpg', '/mint-3.jpg', '/mint-4.jpg']
    const blue = ['/blue-1.jpg', '/blue-2.jpg', '/blue-3.jpg', '/blue-4.jpg']
    const product = {
      image: '/legacy.jpg', images: ['/legacy.jpg'],
      colorImages: [
        { id: 'mint', name: 'Menta', hex: '#0ee2a0', images: mint, isBase: true },
        { id: 'blue', name: 'Kék', hex: '#2850e0', images: blue },
      ],
    }
    expect(getGalleryImagesForColor(product, 'mint')).toEqual(mint)
    expect(getGalleryImagesForColor(product, 'blue')).toEqual(blue)
    expect(getAvailableColorVariants(product.colorImages, true).map(v => v.name)).toEqual(['Menta', 'Kék'])
  })

  it('falls back to base variant images when product.images is empty', () => {
    const gallery = getGalleryImagesForColor(
      {
        image: '',
        images: [],
        colorImages: [
          { id: 'white', name: 'Fehér', hex: '#ffffff', images: ['/base.jpg'], isBase: true },
        ],
      },
      null
    )
    expect(gallery).toEqual(['/base.jpg'])
  })
})
