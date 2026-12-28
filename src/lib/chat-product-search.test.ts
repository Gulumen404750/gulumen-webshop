import { describe, expect, it } from 'vitest'
import {
  buildRecommendedProductsChatBlock,
  extractSearchKeywords,
  isProductSearchQuery,
  resolveChatProductSearchIntent,
  scoreProductAgainstKeywords,
  scoreProductFields,
  type ChatRecommendedProduct,
} from './chat-product-search'

describe('isProductSearchQuery', () => {
  it('detects product intent keywords', () => {
    expect(isProductSearchQuery('Lámpát keresek a nappaliba')).toBe(true)
    expect(isProductSearchQuery('Recommend a bag')).toBe(true)
    expect(isProductSearchQuery('Mit vegyek ajándékba?')).toBe(true)
    expect(isProductSearchQuery('Ajánlj valamit')).toBe(true)
  })

  it('ignores pure shipping / payment questions', () => {
    expect(isProductSearchQuery('Mikor érkezik a csomagom?')).toBe(false)
    expect(isProductSearchQuery('Hogyan tudok fizetni?')).toBe(false)
    expect(isProductSearchQuery('Utánvét helyett fizethetek kártyával?')).toBe(false)
    expect(isProductSearchQuery('Mikor jön meg a karácsonyi rendelésem?')).toBe(false)
  })

  it('keeps purchase intent when order or payment words appear with shopping', () => {
    expect(isProductSearchQuery('I would like to order a lamp')).toBe(true)
    expect(isProductSearchQuery('Can I order a gift for my wife?')).toBe(true)
    expect(isProductSearchQuery('Ajándékot keresek, lehet kártyával fizetni?')).toBe(true)
    expect(isProductSearchQuery('Mit vegyek karácsonyra anyának?')).toBe(true)
    expect(isProductSearchQuery('Karácsonyra kellene valami')).toBe(true)
    expect(isProductSearchQuery('I would like to order a vase')).toBe(true)
    expect(isProductSearchQuery('Szeretnék rendelni egy lámpát')).toBe(true)
  })

  it('blocks own-order and payment-service sentences even with szeretnék / I want', () => {
    expect(isProductSearchQuery('Szeretném lemondani a rendelésemet')).toBe(false)
    expect(isProductSearchQuery('Szeretnék számlát kérni a rendelésemről')).toBe(false)
    expect(isProductSearchQuery('Karácsonyra szeretném megkapni a rendelésemet')).toBe(false)
    expect(isProductSearchQuery('Szeretnék kártyával fizetni')).toBe(false)
    expect(isProductSearchQuery('I want to cancel my order')).toBe(false)
    expect(isProductSearchQuery('I need help with my order')).toBe(false)
    expect(isProductSearchQuery('When will my lamp order arrive?')).toBe(false)
    expect(isProductSearchQuery('I ordered a lamp, where is it?')).toBe(false)
  })

  it('saját rendelés állapotkérdését felismeri', async () => {
    const { isOwnOrderStatusQuestion } = await import('./chat-product-search')
    expect(isOwnOrderStatusQuestion('When will my lamp order arrive?')).toBe(true)
    expect(isOwnOrderStatusQuestion('I ordered a lamp, where is it?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Mikor érkezik a lámpám?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol tart a rendelésem?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol jár a csomagom?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Megjött már a rendelésem?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Feladtátok már?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Mi van a rendelésemmel?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol jár a csomagom? Azonosító: GM-12345')).toBe(true)
    expect(isOwnOrderStatusQuestion('Megjött már a rendelésem? ord_1798400000000_ab12cd34')).toBe(
      true
    )
    expect(isOwnOrderStatusQuestion('Feladtátok már? Azonosító: GM-12345')).toBe(true)
    expect(isOwnOrderStatusQuestion('Mi van a rendelésemmel? Azonosító: GM-12345')).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol tart a rendelésem? Azonosító: GM-12345')).toBe(true)
    expect(
      isOwnOrderStatusQuestion(
        'Hol tart a rendelésem? Rendelésazonosító: ord_1798400000000_ab12cd34'
      )
    ).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol van a rendelésem?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Mikor érkezik a rendelésem?')).toBe(true)
    expect(isOwnOrderStatusQuestion('I would like to order a lamp')).toBe(false)
    expect(isOwnOrderStatusQuestion('Szeretném lemondani a rendelésemet')).toBe(false)
    expect(isOwnOrderStatusQuestion('Már feladtátok, de le szeretném mondani.')).toBe(false)
    expect(
      isOwnOrderStatusQuestion(
        'When will my lamp order arrive? Order ID: ord_1735344000000_abcd1234'
      )
    ).toBe(true)
  })

  it('ignores greetings and thanks', () => {
    expect(isProductSearchQuery('Szia')).toBe(false)
    expect(isProductSearchQuery('Köszönöm')).toBe(false)
  })

  it('beszélgetés, válság és azonosság nem termékkeresés', () => {
    expect(isProductSearchQuery('Csak beszélgetni szeretnék valakivel')).toBe(false)
    expect(isProductSearchQuery('Nehéz napom volt')).toBe(false)
    expect(isProductSearchQuery('Te igazi ember vagy?')).toBe(false)
    expect(isProductSearchQuery('Úgy érzem, kárt tennék magamban.')).toBe(false)
    expect(isProductSearchQuery('Nehéz napom volt, de azért keresek egy lámpát')).toBe(true)
    expect(isProductSearchQuery('I just want someone to talk to.')).toBe(false)
    expect(isProductSearchQuery("I'm spending the holidays alone.")).toBe(false)
    expect(isProductSearchQuery("I've had a really crappy day.")).toBe(false)
    expect(isProductSearchQuery('Miből készült, hogyan készítittek?')).toBe(false)
    expect(isProductSearchQuery("What's it made of and how do you make it?")).toBe(false)
    expect(isProductSearchQuery('I would like to order a lamp')).toBe(true)
    expect(isProductSearchQuery("I've had a rough day, but I'm looking for a lamp.")).toBe(true)
  })
})

describe('resolveChatProductSearchIntent', () => {
  it('keeps a specific product noun even in a gift sentence', () => {
    const intent = resolveChatProductSearchIntent('Lámpát keresek ajándékba')
    expect(intent.isProductSearch).toBe(true)
    expect(intent.recommendOnly).toBe(false)
    expect(intent.specificKeywords.some((k) => k.includes('lámp') || k.includes('lamp'))).toBe(
      true
    )
  })

  it('treats vague recommend / gift phrases as catalog browse, not a missing SKU', () => {
    expect(resolveChatProductSearchIntent('Ajánlj valamit').recommendOnly).toBe(true)
    expect(resolveChatProductSearchIntent('Recommend something please').recommendOnly).toBe(true)
    expect(resolveChatProductSearchIntent('Ajándékot keresek').recommendOnly).toBe(true)
    expect(resolveChatProductSearchIntent('Mit vegyek ajándékba?').recommendOnly).toBe(true)
    expect(
      resolveChatProductSearchIntent('Kéne egy ajándék az aszon szulinapjara').recommendOnly
    ).toBe(true)
    expect(resolveChatProductSearchIntent('ajándék a feleségemnek').recommendOnly).toBe(true)
    expect(resolveChatProductSearchIntent('Mit tudsz adni ehljettte').recommendOnly).toBe(true)
  })
})

describe('scoreProductAgainstKeywords', () => {
  it('does not treat a laptop bag as a lamp', () => {
    const bag = { name: 'Laptop táska', slug: 'laptop-taska', category: 'Táskák' }
    expect(scoreProductAgainstKeywords(bag, ['lámpa', 'lampa', 'lamp'])).toBe(0)
  })

  it('ignores lamp-like words that only appear in an unrelated description', () => {
    const backpack = {
      name: 'Full price product 1',
      slug: 'full-price-1',
      category: 'Táskák',
      description: 'A backpack with a lamp-shaped zipper pull.',
    }
    const fields = scoreProductFields(backpack, ['lámpa', 'lampa', 'lamp'])
    expect(fields.nameScore).toBe(0)
  })

  it('matches stemmed Hungarian lamp names', () => {
    const lamp = { name: 'Asztali lámpa', slug: 'asztali-lampa', category: 'Otthon' }
    expect(scoreProductAgainstKeywords(lamp, extractSearchKeywords('Mutass lámpákat'))).toBeGreaterThan(
      0
    )
  })
})

describe('extractSearchKeywords', () => {
  it('keeps product nouns and drops stop words', () => {
    const kws = extractSearchKeywords('Szeretnék egy asztali lámpát')
    expect(kws.some((k) => k.includes('lámp') || k.includes('lamp'))).toBe(true)
    expect(kws).not.toContain('szeretnék')
    expect(kws).not.toContain('egy')
  })

  it('stems Hungarian plural/accusative so lámpákat matches lámpa', () => {
    const kws = extractSearchKeywords('Mutass lámpákat')
    expect(kws.some((k) => stripMatch(k))).toBe(true)
    expect(kws).not.toContain('mutass')
  })

  it('treats recommend-only phrases as having no product noun keywords', () => {
    expect(extractSearchKeywords('Ajánlj valamit')).toEqual([])
    expect(extractSearchKeywords('Recommend something please')).toEqual([])
  })
})

function stripMatch(k: string): boolean {
  const ascii = k.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return ascii.includes('lamp') || k.includes('lámp')
}

describe('stemSearchToken', () => {
  it('reduces lámpákat to lampa stem', async () => {
    const { stemSearchToken } = await import('./chat-product-search')
    const stems = stemSearchToken('lámpákat')
    expect(stems.some((s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') === 'lampa')).toBe(
      true
    )
  })
})

describe('buildRecommendedProductsChatBlock', () => {
  it('lists products with live prices for the model', () => {
    const products: ChatRecommendedProduct[] = [
      {
        id: 'p1',
        slug: 'asztali-lampa',
        name: 'Asztali lámpa',
        priceHuf: 8990,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/img/lampa.jpg',
        category: 'Otthon',
      },
    ]
    const block = buildRecommendedProductsChatBlock(products)
    expect(block).toContain('[AJÁNLOTT TERMÉKEK')
    expect(block).toContain('Asztali lámpa')
    expect(block).toContain('/termek/asztali-lampa')
    expect(block).toMatch(/8[\u00a0 ]?990 Ft/)
    expect(block).toMatch(/SOHA ne mondd/i)
    expect(block).toMatch(/termékkárty/i)
    expect(block).toMatch(/ÚJ SORON/)
    expect(block).toMatch(/emoji/i)
  })

  it('requires alternatives to be labeled when there is no exact match', () => {
    const products: ChatRecommendedProduct[] = [
      {
        id: 'p1',
        slug: 'taska',
        name: 'Vászon táska',
        priceHuf: 4990,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/img/taska.jpg',
        category: 'Táskák',
      },
    ]
    const block = buildRecommendedProductsChatBlock(products, {
      matchKind: 'alternatives',
      missingExactMatch: true,
    })
    expect(block).toContain('[NINCS PONTOS TERMÉKTALÁLAT')
    expect(block).toMatch(/ALTERNATÍV/i)
    expect(block).toContain('Vászon táska')
    expect(block).toMatch(/nem a kért termék/i)
    expect(block).not.toMatch(/SOHA ne mondd/i)
  })

  it('states clearly when nothing in the catalog matches', () => {
    const block = buildRecommendedProductsChatBlock([], {
      matchKind: 'none',
      missingExactMatch: true,
    })
    expect(block).toContain('[NINCS PONTOS TERMÉKTALÁLAT]')
    expect(block).toMatch(/nincs a kínálatunkban/i)
    expect(block).toMatch(/TILOS kitalált/i)
  })

  it('quotes live EUR for English shoppers without HUF', () => {
    const products: ChatRecommendedProduct[] = [
      {
        id: 'p1',
        slug: 'asztali-lampa',
        name: 'Asztali lámpa',
        priceHuf: 8990,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/img/lampa.jpg',
        category: 'Otthon',
      },
    ]
    const block = buildRecommendedProductsChatBlock(products, {
      display: { locale: 'en', rate: 395 },
    })
    expect(block).toMatch(/Asztali lámpa – €/)
    expect(block).not.toMatch(/Asztali lámpa – [^\n]*(HUF|Ft)/)
    expect(block).toMatch(/NE írj HUF-ot/)
  })

  it('requires the model to list every recommended product by exact name', () => {
    const products: ChatRecommendedProduct[] = [
      {
        id: 'p1',
        slug: 'a',
        name: 'Alpha',
        priceHuf: 1000,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/a.jpg',
        category: 'Otthon',
      },
      {
        id: 'p2',
        slug: 'b',
        name: 'Beta',
        priceHuf: 2000,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/b.jpg',
        category: 'Otthon',
      },
      {
        id: 'p3',
        slug: 'c',
        name: 'Gamma',
        priceHuf: 3000,
        discountPriceHuf: null,
        onSale: false,
        saleStartAt: null,
        saleEndAt: null,
        image: '/c.jpg',
        category: 'Otthon',
      },
    ]
    const block = buildRecommendedProductsChatBlock(products)
    expect(block).toContain('3 db')
    expect(block).toContain('listád hossza = 3')
    expect(block).toContain('Alpha')
    expect(block).toContain('Beta')
    expect(block).toContain('Gamma')
    expect(block).toMatch(/kényelmes párna/)
  })
})

describe('attachableChatProducts', async () => {
  const { attachableChatProducts } = await import('./chat-product-search')
  const sample: ChatRecommendedProduct[] = [
    {
      id: 'p1',
      slug: 'a',
      name: 'A',
      priceHuf: 100,
      discountPriceHuf: null,
      onSale: false,
      saleStartAt: null,
      saleEndAt: null,
      image: '/a.jpg',
      category: 'X',
    },
  ]

  it('returns nothing when exact match was missing and there are no alternatives', () => {
    expect(
      attachableChatProducts(
        { products: sample, matchKind: 'none', missingExactMatch: true },
        sample
      )
    ).toEqual([])
  })

  it('returns labeled alternatives when the exact product is missing', () => {
    expect(
      attachableChatProducts(
        { products: sample, matchKind: 'alternatives', missingExactMatch: true },
        sample
      )
    ).toEqual(sample)
  })

  it('returns verified hits for keyword search', () => {
    expect(
      attachableChatProducts(
        { products: sample, matchKind: 'keyword', missingExactMatch: false },
        sample
      )
    ).toEqual(sample)
  })
})

describe('isReferringToPriorProductRecommendation', async () => {
  const { isReferringToPriorProductRecommendation } = await import('./chat-product-search')
  it('detects Hungarian follow-ups', () => {
    expect(isReferringToPriorProductRecommendation('Az előbbit szeretném')).toBe(true)
    expect(isReferringToPriorProductRecommendation('vízibiciklit keresek')).toBe(false)
  })
})

describe('dismissed products stay out of chat recommendations', () => {
  it('filters excluded ids when merging recommend results', async () => {
    const { excludeDismissedItems } = await import('./wishlist-sync')
    const products = [
      { id: 'keep', name: 'Keep' },
      { id: 'gone', name: 'Gone' },
    ]
    expect(excludeDismissedItems(products, ['gone'])).toEqual([{ id: 'keep', name: 'Keep' }])
  })
})
