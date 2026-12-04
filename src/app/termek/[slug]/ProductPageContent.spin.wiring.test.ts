import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent spin video wiring', () => {
  const page = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')

  it('puts the spin video on the main image only for a mapped slug', () => {
    expect(page).toMatch(/const spinVideo = getProductSpinVideo\(slug\)/)
    expect(page).toMatch(/spinVideo && mainImageIndex === 0 && !showSoldOverlay/)
    expect(page).toContain('webmUrl={spinVideo.webmUrl}')
    expect(page).toContain('mp4Url={spinVideo.mp4Url}')
    expect(page).toContain('poster={cdnGalleryMainUrl(mainImage)}')
    expect(page).toContain('setLightboxOpen(true)')
    expect(page).not.toContain('ProductFrameSpin')
    expect(page).not.toContain('ProductGlbSpin')
    expect(page).not.toContain('model-viewer')
  })

  it('keeps the first photo as the poster under the viewer', () => {
    expect(page).toContain('cdnGalleryMainUrl(mainImage)')
    expect(page).toContain('<SafeProductImage')
  })
})
