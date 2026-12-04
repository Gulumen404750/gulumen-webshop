import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getProductFrameTurntable, getProductTurntable } from '@/lib/product-turntable'

function mountsGlb(slug: string): boolean {
  return getProductTurntable(slug) != null
}

describe('ProductGlbSpin wiring', () => {
  const viewer = readFileSync(join(process.cwd(), 'src/components/ProductGlbSpin.tsx'), 'utf8')
  const frames = readFileSync(join(process.cwd(), 'src/components/ProductFrameSpin.tsx'), 'utf8')
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8')

  it('keeps the GLB viewer off and mounts studio frames for the five slugs', () => {
    expect(mountsGlb('geometrikusvaza')).toBe(false)
    expect(mountsGlb('macskatal-allvany')).toBe(false)
    expect(getProductFrameTurntable('geometrikusvaza')).not.toBeNull()
    expect(getProductFrameTurntable('rolltop-hatizsak-fekete-1')).toBeNull()
    expect(viewer).toContain('if (!PRODUCT_SPIN_ENABLED) return Promise.resolve()')
    expect(frames).not.toContain('model-viewer')
    expect(frames).not.toContain('.glb')
    expect(layout).not.toContain('model-viewer.min.js')
    expect(viewer).toContain('document.head.appendChild(script)')
    expect(card).toMatch(/getProductFrameTurntable\(product\.slug\)/)
    expect(card).toContain('<ProductFrameSpin')
    expect(card).not.toContain('ProductGlbSpin')
    expect(card).toContain('mode="card"')
    expect(card).toContain('cdnCardUrl')
    expect(page).toMatch(/frameSpin && mainImageIndex === 0/)
    expect(page).toContain('mode="page"')
    expect(page).toContain('frameBaseUrl={frameSpin.frameBaseUrl}')
    expect(page).not.toContain('ProductGlbSpin')
    expect(page).toContain('<SafeProductImage')
  })

  it('auto-spins studio frames with drag, and keeps the GLB touch guard', () => {
    expect(frames).toContain('requestAnimationFrame')
    expect(frames).toContain('IntersectionObserver')
    expect(frames).toContain('prefers-reduced-motion: reduce')
    expect(frames).toContain("touchAction: 'pan-y'")
    expect(frames).toContain('PRODUCT_FRAME_IDLE_MS')
    expect(frames).toContain('data-testid="product-frame-lightbox"')
    expect(frames).toContain("e.key === 'Escape'")
    expect(frames).not.toContain('setInterval')
    expect(viewer).toContain('pointer-events-none')
    expect(viewer).toContain("touchAction: 'pan-y'")
    expect(viewer).toContain("touch-action=\"pan-y\"")
    expect(viewer).toContain("mode === 'page' ? { 'camera-controls': true")
    expect(viewer).toContain('PRODUCT_SPIN_CAMERA_ORBIT')
    expect(viewer).toContain('spinRadiansPerSecond()')
    expect(viewer).toContain('acquireCardSpinSlot')
    expect(viewer).toContain('PRODUCT_SPIN_MAX_DPR')
    expect(viewer).toContain('IntersectionObserver')
    expect(viewer).toContain('prefers-reduced-motion: reduce')
    expect(viewer).toContain('document.hidden')
    expect(viewer).toContain('data-testid="product-glb-lightbox"')
    expect(viewer).toContain("e.key === 'Escape'")
    expect(viewer).not.toContain('turntableFrameUrls')
    expect(viewer).not.toContain('setInterval')
  })
})
