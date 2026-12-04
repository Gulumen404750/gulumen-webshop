import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent spin viewer wiring', () => {
  const page = readFileSync(
    join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'),
    'utf8'
  )
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')

  it('mounts the spin viewer only when the slug is in the turntable map', () => {
    expect(page).toMatch(/const turntable = getProductTurntable\(slug\)/)
    expect(page).toMatch(/\{turntable && \(\s*<ProductSpinViewer/)
    expect(page).toContain('frameBaseUrl={turntable.frameBaseUrl}')
    expect(page).toContain('frameCount={turntable.frameCount}')
    expect(page).toContain('framePattern={turntable.framePattern}')
  })

  it('does not put the viewer on list cards and keeps the gallery image', () => {
    expect(card).not.toContain('ProductSpinViewer')
    expect(card).not.toContain('getProductTurntable')
    expect(page).toContain('cdnGalleryMainUrl(mainImage)')
    expect(page).toContain('<SafeProductImage')
  })
})
