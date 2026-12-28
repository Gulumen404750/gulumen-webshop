import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/data'

const CATALOG: Product[] = [
  {
    id: 'p-hook',
    name: 'Asztalra akasztható kulcskampó-készlet',
    nameEn: 'Table hook set',
    slug: 'kulcskampo-keszlet',
    priceHuf: 2490,
    priceEur: 6,
    condition: 'Új',
    category: '3d-otthon',
    image: '/img/hook.jpg',
    images: ['/img/hook.jpg'],
    stock: 7,
    description: 'Kulcskampó.',
    active: true,
    archived: false,
    likesCount: 20,
  },
  {
    id: 'p-tissue',
    name: 'Voronoj-mintás zsebkendőtartó',
    nameEn: 'Voronoi tissue holder',
    slug: 'voronoj-zsebkendotarto',
    priceHuf: 1990,
    priceEur: 5,
    condition: 'Új',
    category: '3d-lakasdekor',
    image: '/img/tissue.jpg',
    images: ['/img/tissue.jpg'],
    stock: 5,
    description: 'Zsebkendőtartó.',
    active: true,
    archived: false,
    likesCount: 18,
  },
  {
    id: 'p-plant',
    name: 'Akváriumi növénytartó peremre',
    nameEn: 'Aquarium plant holder',
    slug: 'akvariumi-novenytarto',
    priceHuf: 1590,
    priceEur: 4,
    condition: 'Új',
    category: '3d-otthon',
    image: '/img/plant.jpg',
    images: ['/img/plant.jpg'],
    stock: 6,
    description: 'Növénytartó.',
    active: true,
    archived: false,
    likesCount: 16,
  },
  {
    id: 'p-lamp',
    name: 'Asztali lámpa',
    nameEn: 'Desk lamp',
    nameDe: 'Tischlampe',
    nameRo: 'Lampă de birou',
    slug: 'asztali-lampa',
    priceHuf: 8990,
    priceEur: 23,
    condition: 'Új',
    category: '3d-otthon',
    image: '/img/lampa.jpg',
    images: ['/img/lampa.jpg'],
    stock: 4,
    description: 'Asztali lámpa olvasáshoz.',
    description_hu: 'Asztali lámpa olvasáshoz.',
    active: true,
    archived: false,
    likesCount: 9,
  },
  {
    id: 'p-frame',
    name: 'Kétkeretes képkeret 9 × 13 cm-es fotókhoz',
    nameEn: 'Double photo frame',
    nameDe: 'Doppelbilderrahmen',
    nameRo: 'Ramă foto dublă',
    slug: 'ketkeretes-kepkeret',
    priceHuf: 810,
    priceEur: 2,
    condition: 'Új',
    category: '3d-lakasdekor',
    image: '/img/frame.jpg',
    images: ['/img/frame.jpg'],
    stock: 10,
    description: 'Asztali képkeret.',
    active: true,
    archived: false,
    likesCount: 5,
  },
  {
    id: 'p-vase',
    name: 'Geometrikus váza',
    nameEn: 'Geometric vase',
    nameDe: 'Geometrische Vase',
    nameRo: 'Vază geometrică',
    slug: 'geometrikus-vaza',
    priceHuf: 1780,
    priceEur: 5,
    condition: 'Új',
    category: '3d-lakasdekor',
    image: '/img/vase.jpg',
    images: ['/img/vase.jpg'],
    stock: 8,
    description: 'Dekor váza.',
    active: true,
    archived: false,
    likesCount: 4,
  },
  {
    id: 'p-otter',
    name: 'Mikulássapkás karácsonyi vidra',
    nameEn: 'Christmas otter',
    nameDe: 'Weihnachtsotter',
    nameRo: 'Vidră de Crăciun',
    slug: 'karacsonyi-vidra',
    priceHuf: 790,
    priceEur: 2,
    condition: 'Új',
    category: '3d-szezonalis',
    image: '/img/otter.jpg',
    images: ['/img/otter.jpg'],
    stock: 9,
    description: 'Ünnepi dísz.',
    active: true,
    archived: false,
    likesCount: 3,
  },
  {
    id: 'p-archived',
    name: 'Archivált titkos termék',
    nameEn: 'Archived secret',
    slug: 'archivalt-titkos',
    priceHuf: 1000,
    priceEur: 3,
    condition: 'Új',
    category: '3d-otthon',
    image: '/img/x.jpg',
    images: ['/img/x.jpg'],
    stock: 1,
    description: 'Nem ajánlható.',
    active: true,
    archived: true,
    likesCount: 99,
  },
]

vi.mock('@/lib/prisma', () => ({
  prisma: {},
  isDbConfigured: () => false,
  shouldUseMockProductsFallback: () => true,
}))

vi.mock('@/lib/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/data')>()
  return {
    ...actual,
    getAllProductsAsync: async () => CATALOG,
  }
})

describe('ajándék és ajánlás keresés', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('a bejelentett ajándékkérés általános ajánlás, nem hiányzó cikkszám', async () => {
    const { resolveChatProductSearchIntent, searchProductsForChat } = await import(
      './chat-product-search'
    )
    const intent = resolveChatProductSearchIntent('Kéne egy ajándék az aszon szulinapjara')
    expect(intent.recommendOnly).toBe(true)
    const search = await searchProductsForChat('Kéne egy ajándék az aszon szulinapjara', {
      locale: 'hu',
    })
    expect(search.missingExactMatch).toBe(false)
    expect(search.matchKind).toBe('catalog_browse')
    expect(search.products.length).toBeGreaterThan(0)
    expect(search.products.length).toBeLessThanOrEqual(3)
    expect(search.products.every((p) => p.id !== 'p-archived')).toBe(true)
    expect(search.products.every((p) => CATALOG.some((c) => c.id === p.id && c.active && !c.archived))).toBe(
      true
    )
  })

  it('ékezet nélküli ajándékkérés is általános ajánlás', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const search = await searchProductsForChat('Kene egy ajandek az aszon szulinapjara', {
      locale: 'hu',
    })
    expect(search.matchKind).toBe('catalog_browse')
    expect(search.missingExactMatch).toBe(false)
    expect(search.products.length).toBeGreaterThan(0)
  })

  it('a helyette-elírás az előző ajándéküzenettel együtt ajánlást ad', async () => {
    const { searchProductsForChat, shouldConsultPriorChatMessages } = await import(
      './chat-product-search'
    )
    expect(
      shouldConsultPriorChatMessages('Mit tudsz adni ehljettte', [
        'Kéne egy ajándék az aszon szulinapjara',
      ])
    ).toBe(true)
    const search = await searchProductsForChat('Mit tudsz adni ehljettte', {
      locale: 'hu',
      priorUserMessages: ['Kéne egy ajándék az aszon szulinapjara'],
    })
    expect(search.matchKind).toBe('catalog_browse')
    expect(search.products.length).toBeGreaterThan(0)
    expect(search.missingExactMatch).toBe(false)
  })

  it('ajándék a feleségemnek általános ajánlás', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const search = await searchProductsForChat('ajándék a feleségemnek', { locale: 'hu' })
    expect(search.matchKind).toBe('catalog_browse')
    expect(search.products.map((p) => p.name)).not.toContain('Archivált titkos termék')
    expect(search.products.length).toBeGreaterThan(0)
  })

  it('lámpát keresek név szerinti találatot ad', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const search = await searchProductsForChat('lámpát keresek', { locale: 'hu' })
    expect(search.matchKind).toBe('keyword')
    expect(search.missingExactMatch).toBe(false)
    expect(search.products.some((p) => p.slug === 'asztali-lampa')).toBe(true)
  })

  it('nem létező konkrét termékhez őszinte hiány és megjelölt alternatíva jár', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const search = await searchProductsForChat('vízibiciklit keresek', { locale: 'hu' })
    expect(search.missingExactMatch).toBe(true)
    expect(search.matchKind).toBe('alternatives')
    expect(search.products.length).toBeGreaterThan(0)
    expect(search.products.length).toBeLessThanOrEqual(3)
    expect(search.products.every((p) => !/vízibicikli|vizibicikli/i.test(p.name))).toBe(true)
  })

  it('szállítási kérdésre nem keres terméket', async () => {
    const { searchProductsForChat, isProductSearchQuery } = await import('./chat-product-search')
    expect(isProductSearchQuery('mikor érkezik a csomagom')).toBe(false)
    const search = await searchProductsForChat('mikor érkezik a csomagom', { locale: 'hu' })
    expect(search.products).toEqual([])
    expect(search.matchKind).toBe('none')
    expect(search.missingExactMatch).toBe(false)
  })

  it('angol, német és román ajándékkérés is általános ajánlás', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const cases = [
      { locale: 'en' as const, message: 'I need a gift for my wife birthday' },
      { locale: 'en' as const, message: 'What can you give instead?' },
      { locale: 'de' as const, message: 'Ich brauche ein Geschenk zum Geburtstag' },
      { locale: 'de' as const, message: 'Was kannst du stattdessen geben?' },
      { locale: 'ro' as const, message: 'Am nevoie de un cadou de ziua de nastere' },
      { locale: 'ro' as const, message: 'Ce poti da in loc?' },
    ]
    for (const row of cases) {
      const search = await searchProductsForChat(row.message, {
        locale: row.locale,
        priorUserMessages:
          row.message.toLowerCase().includes('instead') ||
          row.message.toLowerCase().includes('stattdessen') ||
          row.message.toLowerCase().includes('in loc')
            ? ['I need a gift for my wife birthday']
            : [],
      })
      expect(search.missingExactMatch, row.message).toBe(false)
      expect(search.products.length, row.message).toBeGreaterThan(0)
      expect(['catalog_browse', 'keyword']).toContain(search.matchKind)
    }
  })

  it('rendelés vagy fizetés vásárlási szándékkal ajánlást kap', async () => {
    const { isGiftOrRecommendationQuery, isNonProductChatQuestion, searchProductsForChat } =
      await import('./chat-product-search')
    const lamp = await searchProductsForChat('I would like to order a lamp', { locale: 'en' })
    expect(isNonProductChatQuestion('I would like to order a lamp')).toBe(false)
    expect(lamp.products.some((p) => p.slug === 'asztali-lampa')).toBe(true)
    expect(lamp.missingExactMatch).toBe(false)

    const giftOrder = await searchProductsForChat('Can I order a gift for my wife?', {
      locale: 'en',
    })
    expect(isNonProductChatQuestion('Can I order a gift for my wife?')).toBe(false)
    expect(isGiftOrRecommendationQuery('Can I order a gift for my wife?')).toBe(true)
    expect(giftOrder.products.length).toBeGreaterThan(0)
    expect(giftOrder.missingExactMatch).toBe(false)

    const giftPay = await searchProductsForChat('Ajándékot keresek, lehet kártyával fizetni?', {
      locale: 'hu',
    })
    expect(isNonProductChatQuestion('Ajándékot keresek, lehet kártyával fizetni?')).toBe(false)
    expect(isGiftOrRecommendationQuery('Ajándékot keresek, lehet kártyával fizetni?')).toBe(true)
    expect(giftPay.matchKind).toBe('catalog_browse')
    expect(giftPay.products.length).toBeGreaterThan(0)
  })

  it('az együttérző keresés és a szállításos ajándékkérés ajánlás, a puszta szállítás nem', async () => {
    const { isGiftOrRecommendationQuery, isNonProductChatQuestion, searchProductsForChat } =
      await import('./chat-product-search')
    for (const message of [
      'Elegem van, nem találok semmit az asszonynak',
      'Nem találok semmit a feleségemnek',
      'Ajándékot keresek, és mennyi a szállítás?',
      'Ajándékot szeretnék, mennyibe kerül a szállítás?',
    ]) {
      expect(isNonProductChatQuestion(message), message).toBe(false)
      expect(isGiftOrRecommendationQuery(message), message).toBe(true)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.missingExactMatch, message).toBe(false)
      expect(search.matchKind, message).toBe('catalog_browse')
      expect(search.products.length, message).toBeGreaterThan(0)
    }
    expect(isNonProductChatQuestion('Mennyi a szállítás?')).toBe(true)
    expect(isGiftOrRecommendationQuery('Mennyi a szállítás?')).toBe(false)
    const shippingOnly = await searchProductsForChat('Mennyi a szállítás?', { locale: 'hu' })
    expect(shippingOnly.products).toEqual([])
  })

  it('karácsonyi mit vegyek / kellene mondatok ajándékkérések', async () => {
    const { isGiftOrRecommendationQuery, searchProductsForChat } = await import(
      './chat-product-search'
    )
    for (const message of ['Mit vegyek karácsonyra anyának?', 'Karácsonyra kellene valami']) {
      expect(isGiftOrRecommendationQuery(message), message).toBe(true)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.missingExactMatch, message).toBe(false)
      expect(search.products.length, message).toBeGreaterThan(0)
      expect(['catalog_browse', 'keyword']).toContain(search.matchKind)
    }
  })

  it('saját rendelés és ügyintézés nem kap termékajánlást', async () => {
    const { isGiftOrRecommendationQuery, isNonProductChatQuestion, searchProductsForChat } =
      await import('./chat-product-search')
    const sentences = [
      { locale: 'hu' as const, message: 'Szeretném lemondani a rendelésemet' },
      { locale: 'hu' as const, message: 'Szeretnék számlát kérni a rendelésemről' },
      { locale: 'hu' as const, message: 'Karácsonyra szeretném megkapni a rendelésemet' },
      { locale: 'hu' as const, message: 'Szeretnék kártyával fizetni' },
      { locale: 'en' as const, message: 'I want to cancel my order' },
      { locale: 'en' as const, message: 'I need help with my order' },
    ]
    for (const row of sentences) {
      expect(isNonProductChatQuestion(row.message), row.message).toBe(true)
      expect(isGiftOrRecommendationQuery(row.message), row.message).toBe(false)
      const search = await searchProductsForChat(row.message, { locale: row.locale })
      expect(search.products, row.message).toEqual([])
      expect(search.matchKind, row.message).toBe('none')
    }
  })

  it('order a / rendelni termékmondatok továbbra is ajánlást kapnak', async () => {
    const { isNonProductChatQuestion, searchProductsForChat } = await import('./chat-product-search')
    expect(isNonProductChatQuestion('I would like to order a vase')).toBe(false)
    const vase = await searchProductsForChat('I would like to order a vase', { locale: 'en' })
    expect(vase.products.some((p) => p.slug === 'geometrikus-vaza')).toBe(true)
    expect(vase.missingExactMatch).toBe(false)

    expect(isNonProductChatQuestion('Szeretnék rendelni egy lámpát')).toBe(false)
    const lamp = await searchProductsForChat('Szeretnék rendelni egy lámpát', { locale: 'hu' })
    expect(lamp.products.some((p) => p.slug === 'asztali-lampa')).toBe(true)
    expect(lamp.missingExactMatch).toBe(false)
  })

  it('panasz és fizetés helyette-mondatai nem ajándékkérések', async () => {
    const {
      isGiftOrRecommendationQuery,
      isNonProductChatQuestion,
      searchProductsForChat,
    } = await import('./chat-product-search')
    const sentences = [
      'Törött a csomag, kérek helyette másikat',
      'Hibásat kaptam, helyette másikat kérek',
      'Utánvét helyett fizethetek kártyával?',
    ]
    for (const message of sentences) {
      expect(isNonProductChatQuestion(message), message).toBe(true)
      expect(isGiftOrRecommendationQuery(message), message).toBe(false)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.products, message).toEqual([])
      expect(search.matchKind, message).toBe('none')
    }
  })

  it('panaszszó vásárlási szándék mellett is tiltja az ajánlást', async () => {
    const { isGiftOrRecommendationQuery, isNonProductChatQuestion, searchProductsForChat } =
      await import('./chat-product-search')
    const sentences = [
      'Sérült a lámpa, szeretnék másikat',
      'Visszatérítést kérek, ajándékot keresek helyette',
      'Törött ajándékot kaptam, mit vegyek helyette?',
    ]
    for (const message of sentences) {
      expect(isNonProductChatQuestion(message), message).toBe(true)
      expect(isGiftOrRecommendationQuery(message), message).toBe(false)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.products, message).toEqual([])
    }
  })

  it('szállítás, ajándékpont és rendelés nem kap termékajánlást', async () => {
    const { isGiftOrRecommendationQuery, searchProductsForChat } = await import(
      './chat-product-search'
    )
    const sentences = [
      'Ajánlott küldeményként jön?',
      'Hogyan működik az ajándékpont?',
      'Mikor jön meg a karácsonyi rendelésem?',
    ]
    for (const message of sentences) {
      expect(isGiftOrRecommendationQuery(message), message).toBe(false)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.products, message).toEqual([])
    }
  })

  it('a helyette-elírás szűrő nem fogja meg a hasonló szavakat', async () => {
    const { isFollowUpRecommendationQuery, searchProductsForChat } = await import(
      './chat-product-search'
    )
    for (const message of ['mellette', 'felette', 'helyezte']) {
      expect(isFollowUpRecommendationQuery(message), message).toBe(false)
      const search = await searchProductsForChat(message, { locale: 'hu' })
      expect(search.products, message).toEqual([])
    }
    expect(isFollowUpRecommendationQuery('ehljettte')).toBe(true)
  })

  it('a puszta helyette csak előző ajándék- vagy terméküzenet után ajánl', async () => {
    const { searchProductsForChat } = await import('./chat-product-search')
    const alone = await searchProductsForChat('helyette', { locale: 'hu' })
    expect(alone.products).toEqual([])
    const afterGift = await searchProductsForChat('helyette', {
      locale: 'hu',
      priorUserMessages: ['Kéne egy ajándék az aszon szulinapjara'],
    })
    expect(afterGift.matchKind).toBe('catalog_browse')
    expect(afterGift.products.length).toBeGreaterThan(0)

    const first = await searchProductsForChat('Kéne egy ajándék az aszon szulinapjara', {
      locale: 'hu',
    })
    const instead = await searchProductsForChat('Mit tudsz adni helyette', {
      locale: 'hu',
      priorUserMessages: ['Kéne egy ajándék az aszon szulinapjara'],
      priorProductIds: first.products.map((p) => p.id),
    })
    expect(instead.matchKind).toBe('catalog_browse')
    expect(instead.products.length).toBeGreaterThan(0)
    expect(instead.products.map((p) => p.id).sort()).not.toEqual(
      first.products.map((p) => p.id).sort()
    )
    expect(instead.products.every((p) => !first.products.some((prev) => prev.id === p.id))).toBe(
      true
    )
    const afterComplaint = await searchProductsForChat('helyette', {
      locale: 'hu',
      priorUserMessages: ['Törött a csomag, kérek helyette másikat'],
    })
    expect(afterComplaint.products).toEqual([])
  })
})
