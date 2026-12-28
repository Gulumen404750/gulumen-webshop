import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/data'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'

const CATALOG: Product[] = [
  {
    id: 'p-hook',
    name: 'Asztalra akasztható kulcskampó-készlet',
    nameEn: 'Table hook set',
    nameDe: 'Tischhaken-Set',
    nameRo: 'Set carlige de masa',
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
    nameDe: 'Voronoi-Taschentuchhalter',
    nameRo: 'Suport servetele Voronoi',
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
    nameDe: 'Aquarium-Pflanzenhalter',
    nameRo: 'Suport plante acvariu',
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
    id: 'p-basket',
    name: 'Fali fejkosár',
    nameEn: 'Wall headband holder',
    nameDe: 'Wand-Stirnbandhalter',
    nameRo: 'Suport bentita de perete',
    slug: 'fali-fejkosar',
    priceHuf: 1290,
    priceEur: 4,
    condition: 'Új',
    category: '3d-furdoszoba',
    image: '/img/basket.jpg',
    images: ['/img/basket.jpg'],
    stock: 6,
    description: 'Fali tartó.',
    active: true,
    archived: false,
    likesCount: 2,
  },
  {
    id: 'p-wallart',
    name: 'Dekoratív falikép',
    nameEn: 'Decorative wall art',
    nameDe: 'Dekoratives Wandbild',
    nameRo: 'Tablou decorativ',
    slug: 'dekorativ-falikep',
    priceHuf: 2190,
    priceEur: 6,
    condition: 'Új',
    category: '3d-lakasdekor',
    image: '/img/wallart.jpg',
    images: ['/img/wallart.jpg'],
    stock: 3,
    description: 'Fali dekor.',
    active: true,
    archived: false,
    likesCount: 1,
  },
]

const runGulumenAssistantChat = vi.fn()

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

vi.mock('@/lib/euro-rate', () => ({
  fetchEuroToHufRate: async () => ({ rate: 395, date: '2026-12-27', source: 'fallback' }),
  hufToEur: (huf: number, rate: number) => huf / rate,
}))

vi.mock('@/lib/gulumen-ai/assistant', () => ({
  runGulumenAssistantChat: (...args: unknown[]) => runGulumenAssistantChat(...args),
}))

type ChatTurn = { role: 'user' | 'assistant'; text: string }

async function postChat(
  message: string,
  locale: string,
  messages: ChatTurn[] = [],
  priorProductIds: string[] = []
): Promise<{
  status: number
  text: string
  products?: Array<{ id: string; name: string }>
  productIds?: string[]
  matchKind?: string
  missingExactMatch?: boolean
}> {
  const { POST } = await import('./route')
  const res = await POST(
    new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        locale,
        messages,
        ...(priorProductIds.length > 0 ? { priorProductIds } : {}),
      }),
    })
  )
  const data = (await res.json()) as {
    text?: string
    products?: Array<{ id: string; name: string }>
    productIds?: string[]
    matchKind?: string
    missingExactMatch?: boolean
    error?: string
  }
  return {
    status: res.status,
    text: data.text ?? data.error ?? '',
    products: data.products,
    productIds: data.productIds,
    matchKind: data.matchKind,
    missingExactMatch: data.missingExactMatch,
  }
}

function expectRealCatalogCards(
  products: Array<{ id: string; name: string }> | undefined,
  locale: 'hu' | 'en' | 'de' | 'ro' = 'hu'
) {
  expect(products?.length ?? 0).toBeGreaterThan(0)
  expect(products!.length).toBeLessThanOrEqual(3)
  for (const product of products ?? []) {
    const catalog = CATALOG.find((row) => row.id === product.id)
    expect(catalog).toBeTruthy()
    const expectedName =
      locale === 'en'
        ? catalog!.nameEn || catalog!.name
        : locale === 'de'
          ? catalog!.nameDe || catalog!.nameEn || catalog!.name
          : locale === 'ro'
            ? catalog!.nameRo || catalog!.nameEn || catalog!.name
            : catalog!.name
    expect(product.name).toBe(expectedName)
  }
}

describe('chat ajándékajánlás AI kulcs nélkül', () => {
  const originalKey = process.env.OPENAI_API_KEY

  beforeEach(() => {
    delete process.env.OPENAI_API_KEY
    runGulumenAssistantChat.mockReset()
  })

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = originalKey
  })

  it('a két bejelentett magyar üzenet ajánlást ad, nem ugyanazt az elutasítást', async () => {
    const first = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    expect(first.status).toBe(200)
    expect(first.text).not.toBe(hu.ai.missingProduct)
    expect(first.text).toContain(hu.ai.giftRecommendQuestion)
    expectRealCatalogCards(first.products)
    expect(first.missingExactMatch).toBe(false)

    const second = await postChat(
      'Mit tudsz adni ehljettte',
      'hu',
      [
        { role: 'user', text: 'Kéne egy ajándék az aszon szulinapjara' },
        { role: 'assistant', text: first.text },
      ],
      first.productIds ?? []
    )
    expect(second.status).toBe(200)
    expect(second.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(second.products)
    expect(second.text).toMatch(/kinek|keret/i)
    expect(second.productIds).not.toEqual(first.productIds)
    expect(second.products?.every((p) => !(first.productIds ?? []).includes(p.id))).toBe(true)
    for (const product of second.products ?? []) {
      expect(second.text).toContain(product.name)
    }
  })

  it('ékezet nélküli bejelentett üzenetek is ajánlást adnak', async () => {
    const first = await postChat('Kene egy ajandek az aszon szulinapjara', 'hu')
    expect(first.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(first.products)
    const second = await postChat(
      'Mit tudsz adni ehljettte',
      'hu',
      [
        { role: 'user', text: 'Kene egy ajandek az aszon szulinapjara' },
        { role: 'assistant', text: first.text },
      ],
      first.productIds ?? []
    )
    expect(second.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(second.products)
    expect(second.productIds).not.toEqual(first.productIds)
  })

  it('ajándék a feleségemnek ajánlást és rövid kérdést ad', async () => {
    const reply = await postChat('ajándék a feleségemnek', 'hu')
    expect(reply.text).toContain(hu.ai.giftRecommendQuestion)
    expect(reply.text).not.toContain(hu.ai.missingProduct)
    expectRealCatalogCards(reply.products)
  })

  it('lámpát keresek a katalógus lámpáját ajánlja', async () => {
    const reply = await postChat('lámpát keresek', 'hu')
    expect(reply.missingExactMatch).toBe(false)
    expect(reply.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    expect(reply.products?.every((p) => CATALOG.some((c) => c.id === p.id))).toBe(true)
  })

  it('nem létező termékre őszinte választ és alternatívát ad', async () => {
    const reply = await postChat('vízibiciklit keresek', 'hu')
    expect(reply.missingExactMatch).toBe(true)
    expect(reply.matchKind).toBe('alternatives')
    expect(reply.text).toContain('alternatív')
    expect(reply.text.toLowerCase()).not.toContain('vízibicikli')
    expectRealCatalogCards(reply.products)
  })

  it('csomagkérdésre nem ajánl terméket', async () => {
    const reply = await postChat('mikor érkezik a csomagom', 'hu')
    expect(reply.productIds ?? []).toEqual([])
    expect(reply.products ?? []).toEqual([])
    expect(reply.text).toMatch(/szállítás|feladás|Foxpost|GLS|csomag/i)
  })

  it('angol, német és román ajándékpáros is ajánlást ad AI nélkül', async () => {
    const cases = [
      {
        locale: 'en',
        first: 'I need a gift for my wife birthday',
        second: 'What can you give instead?',
        question: en.ai.giftRecommendQuestion,
        missing: en.ai.missingProduct,
      },
      {
        locale: 'de',
        first: 'Ich brauche ein Geschenk zum Geburtstag meiner Frau',
        second: 'Was kannst du stattdessen geben?',
        question: de.ai.giftRecommendQuestion,
        missing: de.ai.missingProduct,
      },
      {
        locale: 'ro',
        first: 'Am nevoie de un cadou pentru ziua de nastere a sotiei',
        second: 'Ce poti da in loc?',
        question: ro.ai.giftRecommendQuestion,
        missing: ro.ai.missingProduct,
      },
    ]
    for (const row of cases) {
      const first = await postChat(row.first, row.locale)
      expect(first.text, row.locale).not.toBe(row.missing)
      expect(first.text, row.locale).toContain(row.question)
      expectRealCatalogCards(first.products, row.locale as 'en' | 'de' | 'ro')
      const second = await postChat(
        row.second,
        row.locale,
        [
          { role: 'user', text: row.first },
          { role: 'assistant', text: first.text },
        ],
        first.productIds ?? []
      )
      expect(second.text, row.locale).not.toBe(row.missing)
      expectRealCatalogCards(second.products, row.locale as 'en' | 'de' | 'ro')
      expect(second.productIds, row.locale).not.toEqual(first.productIds)
    }
  })

  it('rendelés vagy fizetés vásárlási szándékkal termékkártyát kap', async () => {
    const lamp = await postChat('I would like to order a lamp', 'en')
    expect(lamp.missingExactMatch).toBe(false)
    expect(lamp.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    expect(lamp.products?.every((p) => CATALOG.some((c) => c.id === p.id))).toBe(true)

    const giftOrder = await postChat('Can I order a gift for my wife?', 'en')
    expect(giftOrder.text).toContain(en.ai.giftRecommendQuestion)
    expectRealCatalogCards(giftOrder.products, 'en')

    const giftPay = await postChat('Ajándékot keresek, lehet kártyával fizetni?', 'hu')
    expect(giftPay.text).toContain(hu.ai.giftRecommendQuestion)
    expectRealCatalogCards(giftPay.products)
  })

  it('az együttérző keresés kártyát és együttérző bevezetőt kap', async () => {
    const reply = await postChat('Elegem van, nem találok semmit az asszonynak', 'hu')
    expect(reply.missingExactMatch).toBe(false)
    expect(reply.text).not.toContain(hu.ai.missingProductWithAlternatives)
    expect(reply.text).toMatch(/Sajnálom, hogy nehéz volt választani|eleged van a keresésből/i)
    expectRealCatalogCards(reply.products)
  })

  it('ajándék és szállítás együtt kártyát és külön szállítási bekezdést kap', async () => {
    for (const message of [
      'Ajándékot keresek, és mennyi a szállítás?',
      'Ajándékot szeretnék, mennyibe kerül a szállítás?',
    ]) {
      const reply = await postChat(message, 'hu')
      expect(reply.missingExactMatch, message).toBe(false)
      expectRealCatalogCards(reply.products)
      expect(reply.products?.length, message).toBe(3)
      expect(reply.text, message).toContain(hu.ai.giftRecommendQuestion)
      expect(reply.text, message).toMatch(/25[\s.]?000/)
      const listAt = reply.text.search(/\n1\. /)
      const shippingAt = reply.text.search(/Ingyenes szállítás/)
      expect(listAt, message).toBeGreaterThanOrEqual(0)
      expect(shippingAt, message).toBeGreaterThan(listAt)
    }

    const shippingOnly = await postChat('Mennyi a szállítás?', 'hu')
    expect(shippingOnly.productIds ?? []).toEqual([])
    expect(shippingOnly.products ?? []).toEqual([])
    expect(shippingOnly.text).toMatch(/25[\s.]?000/)
  })

  it('karácsonyi ajándékkérés termékkártyát kap', async () => {
    for (const message of ['Mit vegyek karácsonyra anyának?', 'Karácsonyra kellene valami']) {
      const reply = await postChat(message, 'hu')
      expect(reply.missingExactMatch, message).toBe(false)
      expect(reply.text, message).toContain(hu.ai.giftRecommendQuestion)
      expectRealCatalogCards(reply.products)
    }
  })

  it('saját rendelés, számla, lemondás és fizetési ügyintézés nem kap termékkártyát', async () => {
    const sentences = [
      { locale: 'hu', message: 'Szeretném lemondani a rendelésemet' },
      { locale: 'hu', message: 'Szeretnék számlát kérni a rendelésemről' },
      { locale: 'hu', message: 'Karácsonyra szeretném megkapni a rendelésemet' },
      { locale: 'hu', message: 'Szeretnék kártyával fizetni' },
      { locale: 'en', message: 'I want to cancel my order' },
      { locale: 'en', message: 'I need help with my order' },
    ]
    for (const row of sentences) {
      const reply = await postChat(row.message, row.locale)
      expect(reply.productIds ?? [], row.message).toEqual([])
      expect(reply.products ?? [], row.message).toEqual([])
    }
  })

  it('order a vase és rendelni egy lámpát termékkártyát kap', async () => {
    const vase = await postChat('I would like to order a vase', 'en')
    expect(vase.missingExactMatch).toBe(false)
    expect(vase.products?.some((p) => p.id === 'p-vase')).toBe(true)

    const lamp = await postChat('Szeretnék rendelni egy lámpát', 'hu')
    expect(lamp.missingExactMatch).toBe(false)
    expect(lamp.products?.some((p) => p.id === 'p-lamp')).toBe(true)
  })

  it('panasz, fizetés, küldemény, ajándékpont és rendelés nem kap termékkártyát', async () => {
    const sentences = [
      'Törött a csomag, kérek helyette másikat',
      'Hibásat kaptam, helyette másikat kérek',
      'Utánvét helyett fizethetek kártyával?',
      'Ajánlott küldeményként jön?',
      'Hogyan működik az ajándékpont?',
      'Mikor jön meg a karácsonyi rendelésem?',
      'Sérült a lámpa, szeretnék másikat',
      'mellette',
      'felette',
      'helyezte',
    ]
    for (const message of sentences) {
      const reply = await postChat(message, 'hu')
      expect(reply.productIds ?? [], message).toEqual([])
      expect(reply.products ?? [], message).toEqual([])
      expect(reply.text, message).not.toContain(hu.ai.giftRecommendQuestion)
    }
  })

  it('az ezt kérem visszautalás a korábbi ajánlást tartja meg, nem az alternatívákat', async () => {
    const first = await postChat('lámpát keresek', 'hu')
    expect(first.productIds).toEqual(['p-lamp'])
    const follow = await postChat(
      'Ezt kérem a kosárba',
      'hu',
      [
        { role: 'user', text: 'lámpát keresek' },
        { role: 'assistant', text: first.text },
      ],
      first.productIds ?? []
    )
    expect(follow.productIds).toEqual(['p-lamp'])
    expect(follow.products?.map((p) => p.id)).toEqual(['p-lamp'])
    expect(follow.matchKind).not.toBe('alternatives')
  })
})

describe('chat ajándékajánlás AI válasszal', () => {
  const originalKey = process.env.OPENAI_API_KEY

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test-openai-key'
    runGulumenAssistantChat.mockReset()
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Szívesen segítek ajándékot választani a kínálatból.',
      model: 'gpt-test',
    })
  })

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = originalKey
  })

  it('hiányzó pontos találatnál az AI válaszol, nem a kész elutasító mondat megy vissza azonnal', async () => {
    const reply = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    expect(runGulumenAssistantChat).toHaveBeenCalled()
    expect(reply.text).not.toContain('Szívesen segítek ajándékot választani')
    expect(reply.text).toContain(hu.ai.giftRecommendQuestion)
    expect(reply.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(reply.products)
  })

  it('ha az AI a kártyáktól eltérő termékeket nevez meg, a szerver a valódi neveket adja vissza', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: [
        'Helyette ezeket ajánlom:',
        '1. Dekoratív falikép',
        '2. Személyre szabható bögre',
        '3. Kényelmes pléd',
      ].join('\n'),
      model: 'gpt-test',
    })
    const first = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    expectRealCatalogCards(first.products)
    const reply = await postChat(
      'Mit tudsz adni helyette',
      'hu',
      [
        { role: 'user', text: 'Kéne egy ajándék az aszon szulinapjara' },
        { role: 'assistant', text: first.text },
      ],
      first.productIds ?? []
    )
    expect(reply.status).toBe(200)
    expectRealCatalogCards(reply.products)
    expect(reply.productIds).not.toEqual(first.productIds)
    expect(reply.text).not.toContain('Dekoratív falikép')
    expect(reply.text).not.toContain('Személyre szabható bögre')
    expect(reply.text).not.toContain('Kényelmes pléd')
    for (const product of reply.products ?? []) {
      expect(reply.text).toContain(product.name)
    }
    expect(reply.text).not.toContain('Helyette ezeket ajánlom:')
    expect(reply.text).toContain(hu.ai.giftRecommendQuestion)
  })

  it('ajándékkérésnél a szerver írja a kártyák listáját, a tiszta kérdés megmaradhat', async () => {
    const first = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    const names = (first.products ?? []).map((p) => p.name)
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: `Ajánlom:\n1. ${names[0]}\n2. ${names[1]}\n3. ${names[2]}\nKinek szánod?`,
      model: 'gpt-test',
    })
    const reply = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    expect(reply.text).not.toContain('Ajánlom:')
    expect(reply.text).toContain(hu.ai.giftRecommendQuestion)
    for (const name of names) {
      expect(reply.text).toContain(name)
    }
    expect(reply.text).toContain(`1. ${names[0]}`)
  })

  it('ajándékkérésnél a folyó szövegben kitalált név nem marad meg', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Ajánlom a Dekoratív faliképet, mert jól mutat a nappaliban.',
      model: 'gpt-test',
    })
    const reply = await postChat('Kéne egy ajándék az aszon szulinapjara', 'hu')
    expectRealCatalogCards(reply.products)
    expect(reply.text).not.toContain('Dekoratív falikép')
    for (const product of reply.products ?? []) {
      expect(reply.text).toContain(product.name)
    }
  })

  it('lámpakeresésnél a szállítási listás válasz megmarad', async () => {
    const text = [
      'Az Asztali lámpa jó választás olvasáshoz.',
      'Szállítási lehetőségek:',
      '- FOXPOST',
      '- GLS',
      '- MPL',
    ].join('\n')
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text,
      model: 'gpt-test',
    })
    const reply = await postChat('lámpát keresek', 'hu')
    expect(reply.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    expect(reply.text).toContain('Az Asztali lámpa jó választás olvasáshoz.')
    expect(reply.text).toContain('FOXPOST')
    expect(reply.text).toContain('GLS')
  })

  it('a Kosárba teszem gombra utaló válasz megmarad', async () => {
    const text = 'Ha szeretnéd, kattints a „Kosárba teszem” gombra.'
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text,
      model: 'gpt-test',
    })
    const reply = await postChat('lámpát keresek', 'hu')
    expect(reply.text).toContain('kattints a „Kosárba teszem” gombra')
  })

  it('az angol lámpás válasz megmarad', async () => {
    const text =
      "If you're looking for a lamp, the Desk lamp is a simple choice for a desk. You can open the card below for details."
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text,
      model: 'gpt-test',
    })
    const reply = await postChat('I would like to order a lamp', 'en')
    expect(reply.text.startsWith("If you're looking for a lamp")).toBe(true)
    expect(reply.text).toContain('Desk lamp')
    expect(reply.text).not.toBe(en.ai.giftRecommend)
  })
})
