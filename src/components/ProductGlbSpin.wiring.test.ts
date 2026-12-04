import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getProductTurntable } from '@/lib/product-turntable'

function mountsFor(slug: string): boolean {
  return getProductTurntable(slug) != null
}

describe('ProductGlbSpin wiring', () => {
  const viewer = readFileSync(join(process.cwd(), 'src/components/ProductGlbSpin.tsx'), 'utf8')
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8')

  it('does not mount the viewer while the spin flag is off', () => {
    expect(mountsFor('geometrikusvaza')).toBe(false)
    expect(mountsFor('macskatal-allvany')).toBe(false)
    expect(mountsFor('16-ferohelyes-aaa-elemtarto')).toBe(false)
    expect(mountsFor('rolltop-hatizsak-fekete-1')).toBe(false)
    expect(viewer).toContain('if (!PRODUCT_SPIN_ENABLED) return Promise.resolve()')
    expect(layout).not.toContain('model-viewer.min.js')
    expect(viewer).toContain('document.head.appendChild(script)')
    expect(card).toMatch(/getProductTurntable\(product\.slug\)/)
    expect(card).toMatch(/\{turntable && \(\s*<ProductGlbSpin/)
    expect(card).toContain('mode="card"')
    expect(card).toContain('cdnCardUrl')
    expect(page).toMatch(/turntable && mainImageIndex === 0/)
    expect(page).toContain('mode="page"')
    expect(page).toContain('glbUrl={turntable.glbUrl}')
    expect(page).toContain('<SafeProductImage')
  })

  it('auto-spins cards without hijacking touch, and the page can drag and open', () => {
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
