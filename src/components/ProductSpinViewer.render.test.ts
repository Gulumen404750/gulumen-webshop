import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getProductTurntable } from '@/lib/product-turntable'

/**
 * A termékoldal csak akkor mountolja a nézetet, ha a slug benne van a térképben.
 * A vitest JSX-et nem fordít (jsx: preserve), ezért a render kapu a tiszta lookup
 * és a lap forrása — ugyanaz a feltétel, mint a ProductPageContent-ben.
 */
function spinViewerMountsFor(slug: string): boolean {
  return getProductTurntable(slug) != null
}

describe('ProductSpinViewer render gate', () => {
  const viewer = readFileSync(join(process.cwd(), 'src/components/ProductSpinViewer.tsx'), 'utf8')
  const page = readFileSync(
    join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'),
    'utf8'
  )

  it('renders the viewer only for mapped slugs', () => {
    expect(spinViewerMountsFor('geometrikus-vaza')).toBe(true)
    expect(spinViewerMountsFor('16-ferohelyes-aaa-elemtarto')).toBe(true)
    expect(spinViewerMountsFor('fali-sisaktarto')).toBe(true)
    expect(spinViewerMountsFor('mikulassapkas-karacsonyi-vidra')).toBe(true)
    expect(spinViewerMountsFor('macskatal-allvany')).toBe(true)
    expect(spinViewerMountsFor('rolltop-hatizsak-fekete-1')).toBe(false)
    expect(spinViewerMountsFor('nincs-ilyen')).toBe(false)

    expect(page).toMatch(/const turntable = getProductTurntable\(slug\)/)
    expect(page).toMatch(/\{turntable && \(\s*<ProductSpinViewer/)
    expect(viewer).toContain('data-testid="product-spin-viewer"')
    expect(viewer).toContain("t('product.spin360')")
  })

  it('wires slow auto-spin, pointer drag, lazy preload, and the lightbox', () => {
    expect(viewer).toContain('spinFrameIntervalMs(frameCount, PRODUCT_SPIN_TURN_MS)')
    expect(viewer).toContain('requestAnimationFrame')
    expect(viewer).toContain('setFirstFrameReady(true)')
    expect(viewer).not.toContain('setInterval')
    expect(viewer).toContain('frameIndexAfterDrag')
    expect(viewer).toContain('prefers-reduced-motion: reduce')
    expect(viewer).toContain('IntersectionObserver')
    expect(viewer).toContain("touchAction: 'pan-y'")
    expect(viewer).toContain("touchAction: 'none'")
    expect(viewer).toContain('onPointerDown')
    expect(viewer).toContain('onPointerMove')
    expect(viewer).toContain("e.key === 'Escape'")
    expect(viewer).toContain('history.back()')
    expect(viewer).toContain('data-testid="product-spin-lightbox"')
    expect(viewer).not.toMatch(/setInterval\([\s\S]{0,120},\s*3000\s*\)/)
  })
})
