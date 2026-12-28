import { describe, expect, it } from 'vitest'
import { parseShopColors, shopColorsForProduct } from '@/lib/shop-colors'
import {
  defaultShopColorOptions,
  getAvailableColorVariants,
  getFilamentColorName,
  getGalleryImagesForColor,
  shouldShowStorefrontColorPicker,
} from '@/lib/filamentColors'

const RAW = 'Narancs|Orange|Orange|Portocaliu=#F98C36;Kék|Blue|Blau|Albastru=#2850E0'

describe('shop colors', () => {
  it('parses names and exact spool colors, and skips broken entries', () => {
    const colors = parseShopColors(`${RAW};rossz;Piros=xyz;=#112233;`)
    expect(colors.map((c) => [c.name, c.hex])).toEqual([
      ['Narancs', '#f98c36'],
      ['Kék', '#2850e0'],
    ])
    expect(getFilamentColorName(colors[1], 'de')).toBe('Blau')
  })

  it('stays off without configuration or with a single color', () => {
    expect(shopColorsForProduct({}, undefined, undefined)).toEqual([])
    expect(shopColorsForProduct({}, 'Narancs=#F98C36', undefined)).toEqual([])
  })

  it('offers colors only for PLA stock products without own color photos', () => {
    expect(shopColorsForProduct({ materials: ['PLA'] }, RAW, '')).toHaveLength(2)
    expect(shopColorsForProduct({ materials: [] }, RAW, '')).toHaveLength(2)
    expect(shopColorsForProduct({ materials: ['PETG'] }, RAW, '')).toEqual([])
    expect(shopColorsForProduct({ type: 'sourcing_deal' }, RAW, '')).toEqual([])
    expect(shopColorsForProduct({ sku: 'GUL-1' }, RAW, 'GUL-9, GUL-1')).toEqual([])
    const own = [{ id: 'white', name: 'Fehér', hex: '#ffffff', images: ['/a.jpg'] }]
    expect(shopColorsForProduct({ colorImages: own }, RAW, '')).toEqual([])
  })

  it('shows the picker, keeps product photos, and fills the cart color', () => {
    const colorImages = shopColorsForProduct({}, RAW, '')
    expect(shouldShowStorefrontColorPicker(colorImages, false)).toBe(true)
    expect(getAvailableColorVariants(colorImages, false).some((c) => c.isBase)).toBe(false)
    expect(getGalleryImagesForColor({ images: ['/p.jpg'], colorImages }, colorImages[1].id)).toEqual(['/p.jpg'])
    expect(defaultShopColorOptions({ colorImages })).toEqual({ colorName: 'Narancs', colorHex: '#f98c36' })
    expect(defaultShopColorOptions({ colorImages: undefined })).toBeUndefined()
  })
})
