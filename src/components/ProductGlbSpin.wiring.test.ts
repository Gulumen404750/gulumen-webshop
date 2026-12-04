import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getProductSpinVideo, getProductTurntable } from '@/lib/product-turntable'

function mountsGlb(slug: string): boolean {
  return getProductTurntable(slug) != null
}

describe('ProductGlbSpin wiring', () => {
  const viewer = readFileSync(join(process.cwd(), 'src/components/ProductGlbSpin.tsx'), 'utf8')
  const video = readFileSync(join(process.cwd(), 'src/components/ProductSpinVideo.tsx'), 'utf8')
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8')

  it('keeps the GLB viewer off and mounts the spin video for the five slugs', () => {
    expect(mountsGlb('geometrikusvaza')).toBe(false)
    expect(mountsGlb('macskatal-allvany')).toBe(false)
    expect(getProductSpinVideo('geometrikusvaza')?.webmUrl).toContain('/spin.webm')
    expect(getProductSpinVideo('rolltop-hatizsak-fekete-1')).toBeNull()
    expect(viewer).toContain('if (!PRODUCT_SPIN_ENABLED) return Promise.resolve()')
    expect(video).toContain('type="video/webm"')
    expect(video).toContain('type="video/mp4"')
    expect(video).toContain('preload="metadata"')
    expect(video).toContain('prefers-reduced-motion: reduce')
    expect(video).toContain('IntersectionObserver')
    expect(video).toContain('pointer-events-none')
    expect(video).not.toContain('model-viewer')
    expect(layout).not.toContain('model-viewer.min.js')
    expect(viewer).toContain('document.head.appendChild(script)')
    expect(card).toMatch(/getProductSpinVideo\(product\.slug\)/)
    expect(card).toContain('<ProductSpinVideo')
    expect(card).not.toContain('ProductFrameSpin')
    expect(card).not.toContain('ProductGlbSpin')
    expect(card).toContain('cdnCardUrl')
    expect(page).toMatch(/spinVideo && mainImageIndex === 0/)
    expect(page).toContain('webmUrl={spinVideo.webmUrl}')
    expect(page).toContain('setLightboxOpen(true)')
    expect(page).not.toContain('ProductFrameSpin')
    expect(page).not.toContain('ProductGlbSpin')
    expect(page).toContain('<SafeProductImage')
  })

  it('keeps the disabled GLB touch guard', () => {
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
