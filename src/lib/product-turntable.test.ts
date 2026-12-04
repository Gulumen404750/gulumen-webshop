import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'
import {
  DEFAULT_TURNTABLE_FRAME_COUNT,
  DEFAULT_TURNTABLE_FRAME_PATTERN,
  PRODUCT_SPIN_DRAG_PX_PER_TURN,
  PRODUCT_SPIN_TURN_MS,
  buildProductTurntable,
  frameIndexAfterDrag,
  getProductTurntable,
  spinFrameIntervalMs,
  turntableFrameUrls,
} from '@/lib/product-turntable'

const MAPPED = [
  '16-ferohelyes-aaa-elemtarto',
  'geometrikus-vaza',
  'fali-sisaktarto',
  'mikulassapkas-karacsonyi-vidra',
  'macskatal-allvany',
] as const

describe('product turntable config', () => {
  it('maps only the five slugs to 120 frames under frames120/', () => {
    for (const slug of MAPPED) {
      const config = getProductTurntable(slug)
      expect(config).toEqual({
        frameBaseUrl: `https://gulumen.b-cdn.net/turntable/${slug}`,
        frameCount: DEFAULT_TURNTABLE_FRAME_COUNT,
        framePattern: DEFAULT_TURNTABLE_FRAME_PATTERN,
      })
      const urls = turntableFrameUrls(config!)
      expect(urls).toHaveLength(120)
      expect(urls[0]).toBe(`https://gulumen.b-cdn.net/turntable/${slug}/frames120/frame_000.webp`)
      expect(urls[119]).toBe(`https://gulumen.b-cdn.net/turntable/${slug}/frames120/frame_119.webp`)
      expect(urls.some((url) => url.endsWith('frame_120.webp'))).toBe(false)
    }
  })

  it('lets a product override frame count and the path pattern', () => {
    const custom = buildProductTurntable('pelda-termek', {
      frameCount: 36,
      framePattern: 'spin/frame_%02d.webp',
    })
    const urls = turntableFrameUrls(custom)
    expect(urls).toHaveLength(36)
    expect(urls[0]).toBe('https://gulumen.b-cdn.net/turntable/pelda-termek/spin/frame_00.webp')
    expect(urls[35]).toBe('https://gulumen.b-cdn.net/turntable/pelda-termek/spin/frame_35.webp')
    expect(getProductTurntable('pelda-termek')).toBeNull()
  })

  it('returns null for products that are not in the map', () => {
    expect(getProductTurntable('rolltop-hatizsak-fekete-1')).toBeNull()
    expect(getProductTurntable('geometrikus')).toBeNull()
    expect(getProductTurntable('geometrikus-vaza-masolat')).toBeNull()
    expect(getProductTurntable('Geometrikus-Vaza')).toBeNull()
    expect(getProductTurntable('')).toBeNull()
  })

  it('keeps auto-spin at 12s per turn as one tunable constant, separate from drag', () => {
    expect(PRODUCT_SPIN_TURN_MS).toBe(12_000)
    expect(spinFrameIntervalMs(120)).toBe(100)
    expect(spinFrameIntervalMs(120, PRODUCT_SPIN_TURN_MS)).toBe(100)
    expect(PRODUCT_SPIN_DRAG_PX_PER_TURN).toBe(480)
    expect(PRODUCT_SPIN_DRAG_PX_PER_TURN).not.toBe(PRODUCT_SPIN_TURN_MS)

    const px = PRODUCT_SPIN_DRAG_PX_PER_TURN / 120
    expect(frameIndexAfterDrag(2, px, 120)).toBe(3)
    expect(frameIndexAfterDrag(2, -px, 120)).toBe(1)
    expect(frameIndexAfterDrag(0, -px, 120)).toBe(119)
    expect(frameIndexAfterDrag(119, px, 120)).toBe(0)
    expect(frameIndexAfterDrag(5, PRODUCT_SPIN_DRAG_PX_PER_TURN, 120)).toBe(5)
  })

  it('uses the Hungarian 360° nézet label with en/de/ro parity', () => {
    expect(hu.product.spin360).toBe('360° nézet')
    expect(en.product.spin360.length).toBeGreaterThan(0)
    expect(de.product.spin360.length).toBeGreaterThan(0)
    expect(ro.product.spin360.length).toBeGreaterThan(0)
    for (const dict of [hu, en, de, ro]) {
      expect(dict.product.spin360Loading.length).toBeGreaterThan(0)
      expect(dict.product.spin360Open.length).toBeGreaterThan(0)
      expect(dict.product.spin360Error.length).toBeGreaterThan(0)
    }
  })

  it('already allows gulumen.b-cdn.net in next/image and CSP img-src', () => {
    const nextConfig = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8')
    const csp = readFileSync(join(process.cwd(), 'src/lib/admin-security-headers.ts'), 'utf8')
    expect(nextConfig).toContain("hostname: 'gulumen.b-cdn.net'")
    expect(csp).toContain("img-src 'self' data: blob: https:")
  })
})
