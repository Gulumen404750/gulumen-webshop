import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent GLB spin wiring', () => {
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')

  it('puts the GLB viewer on the main image only for a mapped slug', () => {
    expect(page).toMatch(/const turntable = getProductTurntable\(slug\)/)
    expect(page).toMatch(/turntable && mainImageIndex === 0 && !showSoldOverlay/)
    expect(page).toContain('glbUrl={turntable.glbUrl}')
    expect(page).toContain('mode="page"')
    expect(page).not.toContain('ProductSpinViewer')
    expect(page).not.toContain('framePattern')
  })

  it('keeps the first photo as the poster under the viewer', () => {
    expect(page).toContain('cdnGalleryMainUrl(mainImage)')
    expect(page).toContain('<SafeProductImage')
  })
})
