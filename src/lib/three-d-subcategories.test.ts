import { describe, expect, it } from 'vitest'
import {
  threeDSubcategories,
  is3DProduct,
  getCategoryName,
  type Product,
} from '@/lib/data'

const ORIGINAL_SLUGS = [
  '3d-otthon',
  '3d-konyha',
  '3d-jatek',
  '3d-kert',
  '3d-lakasdekor',
  '3d-eszkozok',
  '3d-kreativ',
  '3d-ajandek',
] as const

const STUDIO_NEW_SLUGS = [
  '3d-kisallat',
  '3d-iroda',
  '3d-furdoszoba',
  '3d-szezonalis',
  '3d-hobbi',
] as const

const REMOVED_SLUGS = ['3d-kacsa', '3d-allatok'] as const

const expectedLabels: Record<
  (typeof STUDIO_NEW_SLUGS)[number],
  { hu: string; en: string; de: string; ro: string }
> = {
  '3d-kisallat': {
    hu: 'Kisállat',
    en: 'Pets',
    de: 'Haustiere',
    ro: 'Animale de companie',
  },
  '3d-iroda': { hu: 'Iroda', en: 'Office', de: 'Büro', ro: 'Birou' },
  '3d-furdoszoba': {
    hu: 'Fürdőszoba',
    en: 'Bathroom',
    de: 'Badezimmer',
    ro: 'Baie',
  },
  '3d-szezonalis': {
    hu: 'Szezonális',
    en: 'Seasonal',
    de: 'Saisonal',
    ro: 'Sezonier',
  },
  '3d-hobbi': { hu: 'Hobbi', en: 'Hobby', de: 'Hobby', ro: 'Hobby' },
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

describe('threeDSubcategories (Gulumen Stúdió–backed)', () => {
  it('keeps the original eight subcategories and adds five Stúdió categories', () => {
    const slugs = threeDSubcategories.map((c) => c.slug)
    for (const slug of ORIGINAL_SLUGS) {
      expect(slugs).toContain(slug)
    }
    for (const slug of STUDIO_NEW_SLUGS) {
      expect(slugs).toContain(slug)
    }
    expect(threeDSubcategories.length).toBe(13)
  })

  it('does not include removed categories (Kacsa, Állatfigurák)', () => {
    const slugs = threeDSubcategories.map((c) => c.slug)
    for (const slug of REMOVED_SLUGS) {
      expect(slugs).not.toContain(slug)
    }
  })

  it.each(STUDIO_NEW_SLUGS)('is3DProduct recognizes category %s', (slug) => {
    expect(is3DProduct(minimalProduct(slug))).toBe(true)
  })

  it.each(STUDIO_NEW_SLUGS)(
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