import { describe, expect, it } from 'vitest'
import {
  threeDSubcategories,
  is3DProduct,
  getCategoryName,
  type Product,
} from '@/lib/data'

const NEW_SLUGS = ['3d-kacsa', '3d-kisallat', '3d-allatok'] as const

const expectedLabels: Record<
  (typeof NEW_SLUGS)[number],
  { hu: string; en: string; de: string; ro: string }
> = {
  '3d-kacsa': { hu: 'Kacsa', en: 'Duck', de: 'Ente', ro: 'Rață' },
  '3d-kisallat': {
    hu: 'Kisállat',
    en: 'Pets',
    de: 'Haustiere',
    ro: 'Animale de companie',
  },
  '3d-allatok': {
    hu: 'Állatfigurák',
    en: 'Animal figures',
    de: 'Tierfiguren',
    ro: 'Figurine animale',
  },
}

function minimalProduct(category: string): Product {
  return {
    id: 'test',
    name: 'Teszt',
    nameEn: 'Test',
    slug: 'test',
    priceHuf: 100,
    priceEur: 1,
    condition: 'Új',
    category,
    image: '/img/x.png',
    images: ['/img/x.png'],
    stock: 1,
    description: '',
  }
}

describe('threeDSubcategories (animal / pet)', () => {
  it('includes the three new subcategories with correct slugs', () => {
    const slugs = threeDSubcategories.map((c) => c.slug)
    for (const slug of NEW_SLUGS) {
      expect(slugs).toContain(slug)
    }
    expect(threeDSubcategories.length).toBe(11)
  })

  it.each(NEW_SLUGS)('is3DProduct recognizes category %s', (slug) => {
    expect(is3DProduct(minimalProduct(slug))).toBe(true)
  })

  it.each(NEW_SLUGS)(
    'getCategoryName returns HU/EN/DE/RO labels for %s',
    (slug) => {
      const sub = threeDSubcategories.find((c) => c.slug === slug)
      expect(sub).toBeDefined()
      const labels = expectedLabels[slug]
      expect(getCategoryName(sub!, 'hu')).toBe(labels.hu)
      expect(getCategoryName(sub!, 'en')).toBe(labels.en)
      expect(getCategoryName(sub!, 'de')).toBe(labels.de)
      expect(getCategoryName(sub!, 'ro')).toBe(labels.ro)
    }
  )
})