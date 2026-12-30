import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent interactive spin wiring', () => {
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')

  it('auto-starts spin on main hero when media exists', () => {
    expect(page).toContain('productHasInteractiveSpin')
    expect(page).toContain('showSpinHero')
    expect(page).toContain('<ProductInteractiveMedia')
    expect(page).toContain('setSpinPaused')
    expect(page).toContain('data-testid="product-gallery-3d"')
    expect(page).toContain('data-testid={`product-gallery-photo-${i}`}')
    expect(page).toContain('onTouchStart={onPhotoTouchStart}')
    expect(page).toContain('onTouchEnd={onPhotoTouchEnd}')
    expect(page).toContain('active={showSpinHero}')
    expect(page).toContain('selectedColorHex={effectiveColor?.hex}')
    expect(page).not.toContain('ProductSpinVideo')
  })
})