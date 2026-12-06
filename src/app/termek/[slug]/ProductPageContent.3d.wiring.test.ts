import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { is3DProduct, productHas3DViewer, hasValidModelUrl } from '@/lib/data'
import type { Product } from '@/lib/data'

describe('ProductPageContent 3D wiring', () => {
  const src = readFileSync(
    join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'),
    'utf-8'
  )

  it('uses productHasInteractiveSpin on the product page', () => {
    expect(src).toMatch(/productHasInteractiveSpin\(product\)/)
    expect(src).toContain('ProductInteractiveMedia')
  })

  it('recognizes newer 3d-* categories and valid model URLs', () => {
    const base = {
      id: 'x',
      slug: 'test',
      name: 'Teszt',
      nameEn: 'Test',
      priceHuf: 1000,
      condition: 'Új' as const,
      image: '/x.png',
    }
    const categories = ['3d-kisallat', '3d-iroda', '3d-furdoszoba', '3d-szezonalis', '3d-hobbi'] as const
    for (const category of categories) {
      const product = { ...base, category, modelUrl: '/models/demo.glb' } as Product
      expect(is3DProduct(product)).toBe(true)
      expect(hasValidModelUrl(product.modelUrl)).toBe(true)
      expect(productHas3DViewer(product)).toBe(true)
    }
    expect(productHas3DViewer({ ...base, category: 'taskak', modelUrl: '  ' } as Product)).toBe(false)
    expect(productHas3DViewer({ ...base, category: 'taskak', modelUrl: '/m.glb' } as Product)).toBe(true)
  })
})