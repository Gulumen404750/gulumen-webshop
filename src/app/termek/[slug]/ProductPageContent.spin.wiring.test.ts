import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent studio frame spin wiring', () => {
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')

  it('puts the studio frame viewer on the main image only for a mapped slug', () => {
    expect(page).toMatch(/const frameSpin = getProductFrameTurntable\(slug\)/)
    expect(page).toMatch(/frameSpin && mainImageIndex === 0 && !showSoldOverlay/)
    expect(page).toContain('frameBaseUrl={frameSpin.frameBaseUrl}')
    expect(page).toContain('frameCount={frameSpin.frameCount}')
    expect(page).toContain('mode="page"')
    expect(page).not.toContain('ProductGlbSpin')
    expect(page).not.toContain('model-viewer')
  })

  it('keeps the first photo as the poster under the viewer', () => {
    expect(page).toContain('cdnGalleryMainUrl(mainImage)')
    expect(page).toContain('<SafeProductImage')
  })
})
