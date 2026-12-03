import { describe, expect, it } from 'vitest'
import { buildProductImageAlt } from './product-image-alt'

describe('buildProductImageAlt', () => {
  it('uses Hungarian card context for listings', () => {
    expect(buildProductImageAlt('Rolltop hátizsák', { context: 'card' })).toBe(
      'Rolltop hátizsák – Gulumen webshop termékkép'
    )
  })

  it('includes gallery index and color for main view', () => {
    expect(
      buildProductImageAlt('Rolltop', {
        context: 'gallery-main',
        index: 2,
        colorName: 'Fekete',
      })
    ).toBe('Rolltop – Fekete szín, 2. termékkép')
  })

  it('builds thumbnail alt with 1-based index', () => {
    expect(
      buildProductImageAlt('Rolltop', { context: 'gallery-thumb', index: 3 })
    ).toBe('Rolltop – 3. kép miniatűr')
  })

  it('never returns empty for blank product name', () => {
    expect(buildProductImageAlt('  ', { context: 'gallery-main' })).toBe('Termék – termékkép')
  })
})