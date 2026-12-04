import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'
import {
  PRODUCT_SPIN_CAMERA_ORBIT,
  PRODUCT_SPIN_ENABLED,
  PRODUCT_SPIN_MAX_DPR,
  PRODUCT_SPIN_TURN_MS,
  frameIndexAt,
  frameIndexFromDrag,
  getProductFrameTurntable,
  getProductTurntable,
  spinRadiansPerSecond,
  turntableFrameUrl,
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
  it('is off, so no slug mounts a viewer', () => {
    expect(PRODUCT_SPIN_ENABLED).toBe(false)
    for (const slug of [...MAPPED, 'geometrikusvaza']) {
      expect(getProductTurntable(slug)).toBeNull()
    }
  })

  it('keeps the GLB filenames for when the flag is turned back on', () => {
    const src = readFileSync(join(process.cwd(), 'src/lib/product-turntable.ts'), 'utf8')
    expect(src).toContain("geometrikusvaza: 'geometrikus-vaza.glb'")
    for (const slug of MAPPED) {
      expect(src).toContain(`'${slug}.glb'`)
    }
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

describe('studio frame turntable', () => {
  it('maps only the five single-part slugs to 120 studio frames', () => {
    for (const slug of [...MAPPED, 'geometrikusvaza']) {
      const spin = getProductFrameTurntable(slug)
      expect(spin).toEqual({
        frameBaseUrl: `https://gulumen.b-cdn.net/turntable/${slug}`,
        frameCount: 120,
      })
      expect(turntableFrameUrl(spin!.frameBaseUrl, 0)).toBe(
        `https://gulumen.b-cdn.net/turntable/${slug}/frame_000.webp`
      )
      expect(turntableFrameUrl(spin!.frameBaseUrl, 119)).toBe(
        `https://gulumen.b-cdn.net/turntable/${slug}/frame_119.webp`
      )
    }
    expect(getProductFrameTurntable('rolltop-hatizsak-fekete-1')).toBeNull()
    expect(getProductFrameTurntable('geometrikus-vaza')).toBeNull()
    expect(getProductFrameTurntable('')).toBeNull()
  })

  it('steps one frame every 100ms across a 12s turn', () => {
    expect(frameIndexAt(0, 120)).toBe(0)
    expect(frameIndexAt(100, 120)).toBe(1)
    expect(frameIndexAt(250, 120)).toBe(2)
    expect(frameIndexAt(12_000, 120)).toBe(0)
    expect(frameIndexFromDrag(10, 40, 120, 8)).toBe(15)
    expect(frameIndexFromDrag(2, -24, 120, 8)).toBe(119)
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
