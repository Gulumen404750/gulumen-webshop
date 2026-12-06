import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductGlbSpin wiring', () => {
  const viewer = readFileSync(join(process.cwd(), 'src/components/ProductGlbSpin.tsx'), 'utf8')
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')

  it('card and page use unified interactive media', () => {
    expect(card).toContain('ProductInteractiveMedia')
    expect(card).toContain('productHasInteractiveSpin')
    expect(card).toContain('aspect-[3/4]')
    expect(card).not.toContain('ProductSpinVideo')
    expect(page).toContain('ProductInteractiveMedia')
    expect(page).toContain('productHasInteractiveSpin')
    expect(page).toContain('aspect-[3/4]')
    expect(page).not.toContain('ProductSpinVideo')
  })

  it('keeps GLB viewer capabilities', () => {
    expect(viewer).toContain('spinRadiansPerSecond()')
    expect(viewer).toContain('product.spinPause')
    expect(viewer).toContain('rotationPaused')
  })
})