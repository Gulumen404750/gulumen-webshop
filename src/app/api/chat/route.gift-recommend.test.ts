import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/data'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'

const CATALOG: Product[] = [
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
]

const runGulumenAssistantChat = vi.fn()
const getAllProductsAsync = vi.fn(async () => CATALOG)
const loadChatProductContext = vi.fn(async () => ({
  ...CATALOG[0], discountPriceHuf: null, onSale: false,
  saleStartAt: null, saleEndAt: null, description_hu: CATALOG[0].description,
  aiKnowledgeBase: null, active: true, archived: false,
}))

vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => ({ ok: true }) }))
vi.mock('@/lib/chat-product-context', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/chat-product-context')>(),
  loadChatProductContext: (...args: unknown[]) => loadChatProductContext(...args as []),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {},
  isDbConfigured: () => false,
  shouldUseMockProductsFallback: () => true,
}))

vi.mock('@/lib/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/data')>()
  return {
    ...actual,
    getAllProductsAsync: () => getAllProductsAsync(),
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
  priorProductIds: string[] = [],
  productSlug?: string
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
        ...(productSlug ? { productSlug } : {}),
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

    const second = await postChat('Mit tudsz adni ehljettte', 'hu', [
      { role: 'user', text: 'Kéne egy ajándék az aszon szulinapjara' },
      { role: 'assistant', text: first.text },
    ])
    expect(second.status).toBe(200)
    expect(second.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(second.products)
    expect(second.text).toMatch(/kinek|keret/i)
  })

  it('ékezet nélküli bejelentett üzenetek is ajánlást adnak', async () => {
    const first = await postChat('Kene egy ajandek az aszon szulinapjara', 'hu')
    expect(first.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(first.products)
    const second = await postChat('Mit tudsz adni ehljettte', 'hu', [
      { role: 'user', text: 'Kene egy ajandek az aszon szulinapjara' },
      { role: 'assistant', text: first.text },
    ])
    expect(second.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(second.products)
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
      const second = await postChat(row.second, row.locale, [
        { role: 'user', text: row.first },
        { role: 'assistant', text: first.text },
      ])
      expect(second.text, row.locale).not.toBe(row.missing)
      expectRealCatalogCards(second.products, row.locale as 'en' | 'de' | 'ro')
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
    expect(reply.text).toContain('Szívesen segítek ajándékot választani')
    expect(reply.text).not.toBe(hu.ai.missingProduct)
    expectRealCatalogCards(reply.products)
  })
})

describe('chat conversation never revives or injects product suggestions', () => {
  const prior: ChatTurn[] = [
    { role: 'user', text: 'lámpát keresek' },
    { role: 'assistant', text: 'Egy asztali lámpát találtam.' },
  ]
  const cases = [
    ['hu', 'Csak beszélgetni akarok veled.'],
    ['hu', 'Szeretnék beszélni a termékekről.'],
    ['hu', 'Ne ajánlj terméket!'],
    ['hu', 'Ezt szeretném megbeszélni veled.'],
    ['hu', 'Mit ajánlasz vacsorára?'],
    ['hu', 'Ma van a születésnapom.'],
    ['hu', 'Mennyibe kerül a buszjegy?'],
    ['hu', 'Helyette beszéljünk a fociról.'],
    ['hu', 'Köszönöm!'],
    ['en', 'I just want to chat about gifts.'],
    ['en', 'Do not recommend products.'],
    ['de', 'Ich möchte mich über Produkte unterhalten.'],
    ['ro', 'Nu vreau produse, doar să vorbim.'],
  ] as const

  beforeEach(() => {
    vi.stubEnv('OPENAI_API_KEY', '')
    getAllProductsAsync.mockClear()
    runGulumenAssistantChat.mockReset()
    loadChatProductContext.mockClear()
  })
  afterEach(() => vi.unstubAllEnvs())

  it.each(cases)('no cards, catalog query or missing-product fallback (%s: %s)', async (locale, message) => {
    const reply = await postChat(message, locale, prior, ['p-lamp'], 'asztali-lampa')
    expect(reply.status).toBe(200)
    expect(reply.productIds ?? []).toEqual([])
    expect(reply.products ?? []).toEqual([])
    expect(reply.matchKind).toBe('none')
    expect(reply.missingExactMatch).toBe(false)
    expect(reply.text).not.toMatch(/kínálatunkból|current range|aktuellen Sortiment|oferta noastră|néhány ötlet|few ideas/i)
    expect(getAllProductsAsync).not.toHaveBeenCalled()
  })

  it('no old recommendation after the customer changed topics', async () => {
    const reply = await postChat('Mennyibe kerül?', 'hu', [
      ...prior,
      { role: 'user', text: 'Beszéljünk a buszjegyekről.' },
      { role: 'assistant', text: 'Rendben, beszéljünk a buszjegyekről.' },
    ], ['p-lamp'])
    expect(reply.productIds ?? []).toEqual([])
    expect(getAllProductsAsync).not.toHaveBeenCalled()
  })

  it('generic recommendation wording after a non-shopping topic does not trigger products', async () => {
    const reply = await postChat('Mit ajánlasz?', 'hu', [
      { role: 'user', text: 'Beszéljünk a vacsora ötletekről.' },
      { role: 'assistant', text: 'Mit szeretnél készíteni?' },
    ], ['p-lamp'])
    expect(reply.productIds).toBeUndefined()
    expect(reply.matchKind).toBe('none')
    expect(getAllProductsAsync).not.toHaveBeenCalled()
  })

  it('an explicit current request still finds verified catalog items after a neutral turn', async () => {
    const reply = await postChat('lámpát keresek', 'hu', [
      { role: 'user', text: 'Beszéljünk a fociról.' },
      { role: 'assistant', text: 'Rendben.' },
    ])
    expect(reply.productIds).toEqual(['p-lamp'])
    expect(getAllProductsAsync).toHaveBeenCalled()
  })

  it.each([
    ['hu', 'Ajánlj termékeket'],
    ['hu', 'Mutass termékeket'],
    ['en', 'Show me products'],
  ] as const)('explicit product browse overrides previous neutral conversation (%s: %s)', async (locale, message) => {
    const reply = await postChat(message, locale, [
      { role: 'user', text: 'Beszéljünk a fociról.' },
      { role: 'assistant', text: 'Rendben.' },
    ])
    expectRealCatalogCards(reply.products, locale)
    expect(getAllProductsAsync).toHaveBeenCalled()
  })

  it('a current factual follow-up can refer to a verified previous item', async () => {
    const reply = await postChat('Mennyibe kerül?', 'hu', prior, ['p-lamp'])
    expect(reply.productIds).toEqual(['p-lamp'])
    expect(reply.matchKind).toBe('keyword')
  })

  it.each([
    ['hu', 'Szeretnék beszélgetni veled.', 'Persze, miről szeretnél beszélgetni?'],
    ['en', 'I just want to chat about gifts.', 'Of course, what is on your mind?'],
    ['de', 'Ich möchte mich über Produkte unterhalten.', 'Gern, was interessiert dich?'],
    ['ro', 'Nu vreau produse, doar să vorbim.', 'Sigur, despre ce vrei să vorbim?'],
  ] as const)('AI receives a strict conversational policy in %s', async (locale, message, answer) => {
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key')
    runGulumenAssistantChat.mockResolvedValue({ ok: true, model: 'gpt-test', text: answer })
    const reply = await postChat(message, locale, prior, ['p-lamp'], 'asztali-lampa')
    expect(reply.status).toBe(200)
    expect(reply.text).toBe(answer)
    expect(reply.productIds).toBeUndefined()
    expect(loadChatProductContext).not.toHaveBeenCalled()
    const input = runGulumenAssistantChat.mock.calls[0][0]
    expect(input.includeCatalogKnowledge).toBe(false)
    const blocks: string = input.extraSystemBlocks.join('\n')
    expect(blocks).toContain('CONVERSATION / NO PRODUCT RECOMMENDATIONS')
    expect(blocks).toContain('Do not recommend, promote, list, sell or offer products')
    expect(blocks).not.toContain('[AJÁNLOTT TERMÉKEK')
    expect(blocks).not.toContain('[NINCS PONTOS TERMÉKTALÁLAT')
    expect(blocks).not.toContain('[AKTUÁLIS TERMÉK ÉLES ADATAI]')
  })

  it.each(['Mennyibe kerül?', 'Mennyibe kerül ez a termék?', 'Mekkora a termék?', 'Ne ajánlj semmit, mennyibe kerül?'])('product page facts are available without recommending other items: %s', async (question) => {
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key')
    runGulumenAssistantChat.mockResolvedValue({ ok: true, model: 'gpt-test', text: '8 990 Ft.' })
    const reply = await postChat(question, 'hu', prior, ['p-frame'], 'asztali-lampa')
    expect(reply.text).toBe('8 990 Ft.')
    expect(reply.productIds).toBeUndefined()
    expect(loadChatProductContext).toHaveBeenCalledWith({ productId: null, productSlug: 'asztali-lampa' })
    const input = runGulumenAssistantChat.mock.calls[0][0]
    expect(input.includeCatalogKnowledge).toBe(false)
    const blocks: string = input.extraSystemBlocks.join('\n')
    expect(blocks).toContain('[AKTUÁLIS TERMÉK ÉLES ADATAI]')
    expect(blocks).toContain('CONVERSATION / NO PRODUCT RECOMMENDATIONS')
    expect(blocks).toContain('without recommending other items')
  })

  it('the AI gets verified hits only for explicit shopping and can use product knowledge', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key')
    runGulumenAssistantChat.mockResolvedValue({ ok: true, model: 'gpt-test', text: 'Egy asztali lámpát találtam.' })
    const reply = await postChat('lámpát keresek', 'hu')
    expect(reply.productIds).toEqual(['p-lamp'])
    const input = runGulumenAssistantChat.mock.calls[0][0]
    expect(input.includeCatalogKnowledge).toBe(true)
    expect(input.extraSystemBlocks.join('\n')).toContain('EXPLICIT SHOPPING REQUEST')
    expect(input.extraSystemBlocks.join('\n')).toContain('[AJÁNLOTT TERMÉKEK')
  })
})
