import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'
import {
  PRODUCT_SPIN_CAMERA_ORBIT,
  PRODUCT_SPIN_ENVIRONMENT,
  PRODUCT_SPIN_MAX_DPR,
  PRODUCT_SPIN_METALNESS,
  PRODUCT_SPIN_ROUGHNESS,
  PRODUCT_SPIN_SHADOW_INTENSITY,
  PRODUCT_SPIN_SHADOW_SOFTNESS,
  PRODUCT_SPIN_TONE_MAPPING,
  PRODUCT_SPIN_TURN_MS,
  getProductTurntable,
  spinRadiansPerSecond,
  srgbHexToLinearRgba,
} from '@/lib/product-turntable'
import {
  acquireCardSpinSlot,
  cardSpinSlotCount,
  releaseCardSpinSlot,
  resetCardSpinSlots,
} from '@/lib/product-spin-slots'

const MAPPED = [
  '16-ferohelyes-aaa-elemtarto',
  'fali-sisaktarto',
  'mikulassapkas-karacsonyi-vidra',
  'macskatal-allvany',
] as const

describe('product turntable GLB config', () => {
  it('maps only the five slugs to live GLB urls and photo colors', () => {
    expect(getProductTurntable('16-ferohelyes-aaa-elemtarto')).toEqual({
      glbUrl: 'https://gulumen.b-cdn.net/3d-modellek/16-ferohelyes-aaa-elemtarto.glb',
      color: '#e7dfd7',
    })
    expect(getProductTurntable('geometrikusvaza')).toEqual({
      glbUrl: 'https://gulumen.b-cdn.net/3d-modellek/geometrikus-vaza.glb',
      color: '#b6bca8',
    })
    expect(getProductTurntable('fali-sisaktarto')).toEqual({
      glbUrl: 'https://gulumen.b-cdn.net/3d-modellek/fali-sisaktarto.glb',
      color: '#b6c6d5',
    })
    expect(getProductTurntable('mikulassapkas-karacsonyi-vidra')).toEqual({
      glbUrl: 'https://gulumen.b-cdn.net/3d-modellek/mikulassapkas-karacsonyi-vidra.glb',
      color: '#dcbc9d',
    })
    expect(getProductTurntable('macskatal-allvany')).toEqual({
      glbUrl: 'https://gulumen.b-cdn.net/3d-modellek/macskatal-allvany.glb',
      color: '#bac1ae',
    })
    for (const slug of MAPPED) {
      expect(getProductTurntable(slug)?.glbUrl).toBe(`https://gulumen.b-cdn.net/3d-modellek/${slug}.glb`)
    }
  })

  it('converts sRGB photo hex to a linear glTF base color', () => {
    expect(srgbHexToLinearRgba('#ffffff')).toEqual([1, 1, 1, 1])
    expect(srgbHexToLinearRgba('#000000')).toEqual([0, 0, 0, 1])
    const [r] = srgbHexToLinearRgba('#e7dfd7')
    expect(r).toBeGreaterThan(0)
    expect(r).toBeLessThan(0xe7 / 255)
  })

  it('returns null for products that are not in the map', () => {
    expect(getProductTurntable('rolltop-hatizsak-fekete-1')).toBeNull()
    expect(getProductTurntable('geometrikus')).toBeNull()
    expect(getProductTurntable('geometrikus-vaza')).toBeNull()
    expect(getProductTurntable('geometrikus-vaza-masolat')).toBeNull()
    expect(getProductTurntable('')).toBeNull()
  })

  it('keeps a 12s turn and a 3/4 camera as the tunable spin setup', () => {
    expect(PRODUCT_SPIN_TURN_MS).toBe(12_000)
    expect(spinRadiansPerSecond()).toBeCloseTo((Math.PI * 2) / 12, 5)
    expect(PRODUCT_SPIN_CAMERA_ORBIT).toBe('40deg 55deg auto')
    expect(PRODUCT_SPIN_MAX_DPR).toBe(1.5)
    expect(PRODUCT_SPIN_ENVIRONMENT).toBe('/hdr/studio-soft.hdr')
    expect(PRODUCT_SPIN_TONE_MAPPING).toBe('neutral')
    expect(PRODUCT_SPIN_SHADOW_INTENSITY).toBe('1')
    expect(PRODUCT_SPIN_SHADOW_SOFTNESS).toBe('0.8')
    expect(PRODUCT_SPIN_ROUGHNESS).toBeGreaterThanOrEqual(0.6)
    expect(PRODUCT_SPIN_ROUGHNESS).toBeLessThanOrEqual(0.7)
    expect(PRODUCT_SPIN_METALNESS).toBe(0)
  })

  it('keeps the Hungarian 360° label', () => {
    expect(hu.product.spin360).toBe('360° nézet')
    for (const dict of [en, de, ro]) {
      expect(dict.product.spin360.length).toBeGreaterThan(0)
      expect(dict.product.spin360Open.length).toBeGreaterThan(0)
    }
  })

  it('already allows the CDN host for images and https connections', () => {
    const nextConfig = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8')
    const csp = readFileSync(join(process.cwd(), 'src/lib/admin-security-headers.ts'), 'utf8')
    expect(nextConfig).toContain("hostname: 'gulumen.b-cdn.net'")
    expect(csp).toContain("img-src 'self' data: blob: https:")
    expect(csp).toContain("connect-src 'self' https:")
  })
})

describe('card spin slots', () => {
  it('allows at most four concurrent list viewers', () => {
    resetCardSpinSlots()
    expect(acquireCardSpinSlot('a')).toBe(true)
    expect(acquireCardSpinSlot('b')).toBe(true)
    expect(acquireCardSpinSlot('c')).toBe(true)
    expect(acquireCardSpinSlot('d')).toBe(true)
    expect(acquireCardSpinSlot('e')).toBe(false)
    expect(cardSpinSlotCount()).toBe(4)
    expect(acquireCardSpinSlot('a')).toBe(true)
    releaseCardSpinSlot('b')
    expect(acquireCardSpinSlot('e')).toBe(true)
    expect(cardSpinSlotCount()).toBe(4)
    resetCardSpinSlots()
  })
})
