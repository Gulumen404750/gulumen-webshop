import { beforeEach, describe, expect, it, vi } from 'vitest'

const findMany = vi.fn()

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => true,
  prisma: {
    product: {
      findMany: (...args: unknown[]) => findMany(...args),
    },
  },
}))

describe('getAllProductsFromDb media sanitization', () => {
  beforeEach(() => {
    findMany.mockReset()
  })

  it('strips AccessKey from serialized public product media', async () => {
    findMany.mockResolvedValue([
      {
        id: 'p1',
        slug: 'test',
        name: 'Test',
        nameEn: null,
        nameDe: null,
        nameRo: null,
        description_hu: '',
        description_en: '',
        description_de: '',
        description_ro: '',
        condition: 'Új',
        category: 'hatizsak',
        image: 'https://gulumen.b-cdn.net/main.webp?AccessKey=secret',
        images: ['https://gulumen.b-cdn.net/main.webp?AccessKey=secret'],
        images360: [],
        colorImages: [
          {
            id: 'base',
            name: 'Base',
            hex: '#000',
            images: ['https://gulumen.b-cdn.net/c.webp?accesskey=secret'],
          },
        ],
        modelUrl: '/models/x.glb?AccessKey=secret',
        priceHuf: 1000,
        priceEur: 3,
        discountPriceHuf: null,
        discountPriceEur: null,
        stock: 1,
        variants: null,
        materials: [],
        isNew: false,
        onSale: false,
        active: true,
        archived: false,
        saleStartAt: null,
        saleEndAt: null,
        isColorable: false,
        likesCount: 0,
        type: 'stock',
        sourcingEnabled: false,
        dealStartAt: null,
        dealEndAt: null,
        previewFrom: null,
        maxOrders: null,
        sourcingStatus: null,
      },
    ])

    vi.resetModules()
    const { getAllProductsFromDb } = await import('@/lib/products')
    const products = await getAllProductsFromDb()
    expect(products).toHaveLength(1)
    const p = products[0]
    const blob = JSON.stringify(p)
    expect(blob.toLowerCase()).not.toContain('accesskey')
    expect(p.image).toBe('https://gulumen.b-cdn.net/main.webp')
    expect(p.modelUrl).toBe('/models/x.glb')
    const variants = p.colorImages as { images: string[] }[]
    expect(variants[0].images[0]).toBe('https://gulumen.b-cdn.net/c.webp')
  })
})