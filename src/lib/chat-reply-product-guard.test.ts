import { describe, expect, it } from 'vitest'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import {
  chatReplyNamesDisallowedProduct,
  enforceChatReplyProductNames,
  isChatRecommendationTurn,
} from './chat-reply-product-guard'
import type { ChatRecommendedProduct } from './chat-product-search'

function product(id: string, name: string): ChatRecommendedProduct {
  return {
    id,
    slug: id,
    name,
    priceHuf: 1000,
    discountPriceHuf: null,
    onSale: false,
    saleStartAt: null,
    saleEndAt: null,
    image: '/img.jpg',
    category: '3d-otthon',
  }
}

const CARDS = [
  product('p-hook', 'Asztalra akasztható kulcskampó-készlet'),
  product('p-tissue', 'Voronoj-mintás zsebkendőtartó'),
  product('p-plant', 'Akváriumi növénytartó peremre'),
]

const NAPKIN_CARDS = [
  product('p-plant-strap', 'Növény kötöző'),
  product('p-napkin', 'Szalvéta tartó – körök'),
  product('p-cable', 'Kábel rendező klipsz'),
]

const LAMP_CARDS = [product('p-lamp', 'Asztali lámpa')]
const LAMP_CARDS_EN = [product('p-lamp', 'Desk lamp')]

const CATALOG_NAMES = [
  ...CARDS.map((p) => p.name),
  ...NAPKIN_CARDS.map((p) => p.name),
  'Asztali lámpa',
  'Desk lamp',
  'Geometrikus váza',
  'Dekoratív falikép',
]

describe('chat válasz terméknév-ellenőrzés', () => {
  it('ajánláskérésnél a szerver írja a bevezetőt, a listát és a kérdést', () => {
    const guarded = enforceChatReplyProductNames({
      text: 'Szívesen segítek ajándékot választani a kínálatból. Kinek szánod?',
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Kéne egy ajándék az aszon szulinapjara',
    })
    expect(guarded).toContain('1. Asztalra akasztható kulcskampó-készlet')
    expect(guarded).toContain('2. Voronoj-mintás zsebkendőtartó')
    expect(guarded).toContain('3. Akváriumi növénytartó peremre')
    expect(guarded).toContain(hu.ai.giftRecommendQuestion)
    expect(guarded).not.toContain('Holdfény')
  })

  it('ajánláskérésnél a modell listáját és kitalált nevét nem használja', () => {
    const hallucinated = [
      'Szívesen adok mást:',
      '1. Dekoratív falikép',
      '2. Személyre szabható bögre',
      '3. Kényelmes pléd',
    ].join('\n')
    const guarded = enforceChatReplyProductNames({
      text: hallucinated,
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Mit tudsz adni helyette',
    })
    expect(guarded).toContain('Asztalra akasztható kulcskampó-készlet')
    expect(guarded).toContain('Voronoj-mintás zsebkendőtartó')
    expect(guarded).toContain('Akváriumi növénytartó peremre')
    expect(guarded).not.toContain('Dekoratív falikép')
    expect(guarded).not.toContain('Személyre szabható bögre')
    expect(guarded).not.toContain('Kényelmes pléd')
    expect(guarded).toContain(hu.ai.giftRecommendQuestion)
  })

  it('nem katalógusbeli kitalált név folyó szövegben ajánláskor nem marad a válaszban', () => {
    const text = 'Ajánlom a Holdfény asztali lámpát, nagyon szép. Kinek szánod?'
    const guarded = enforceChatReplyProductNames({
      text,
      allowedProducts: NAPKIN_CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Ajándékot keresek',
    })
    expect(guarded).not.toContain('Holdfény asztali lámpát')
    expect(guarded).not.toContain('Holdfény')
    expect(guarded).toContain('1. Növény kötöző')
    expect(guarded).toContain('2. Szalvéta tartó – körök')
    expect(guarded).toContain('3. Kábel rendező klipsz')
    expect(guarded).toContain(hu.ai.giftRecommendQuestion)
  })

  it('együttérző ajándékkérésre együttérző szerverbevezetőt ír', () => {
    const guarded = enforceChatReplyProductNames({
      text: 'Egy személyre szabott bögre vagy egy puha pléd mindig jó választás!',
      allowedProducts: NAPKIN_CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Elegem van, nem találok semmit az asszonynak',
    })
    expect(guarded.toLowerCase()).toMatch(/sajnálom|értem/)
    expect(guarded).not.toContain('személyre szabott bögre')
    expect(guarded).not.toContain('puha pléd')
    expect(guarded).toContain('Szalvéta tartó – körök')
  })

  it('a Gulumen, Vásárló, FOXPOST, Anyukádnak szavak önmagukban nem dobnak el más választ', () => {
    const text = 'Anyukádnak a FOXPOST is jó lehet. A Vásárló a Gulumen oldalon tud fizetni.'
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: LAMP_CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
        recommendationRequest: false,
      })
    ).toBe(text)
  })

  it('ajándék és szállítás egy üzenetben: a szállítási szöveg a lista után külön bekezdés', () => {
    const shipping = hu.ai.shipping.replace('{shippingThreshold}', '25 000 Ft')
    const guarded = enforceChatReplyProductNames({
      text: 'Szállítási lehetőségek:\n- FOXPOST\nAjánlom a Holdfény asztali lámpát.',
      allowedProducts: NAPKIN_CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Ajándékot keresek, és mennyi a szállítás?',
      shippingText: shipping,
    })
    const listAt = guarded.indexOf('1. Növény kötöző')
    const shippingAt = guarded.indexOf('Ingyenes szállítás')
    expect(listAt).toBeGreaterThanOrEqual(0)
    expect(shippingAt).toBeGreaterThan(listAt)
    expect(guarded).toContain('25 000 Ft')
    expect(guarded).not.toMatch(/Szállítási lehetőségek:\n1\./)
    expect(guarded).not.toContain('Holdfény')
  })

  it('hiányzó pontos találatnál egyszer szabadkozik, a kérdés a lista után jön', () => {
    const guarded = enforceChatReplyProductNames({
      text: 'Sajnos pontosan ilyen terméket nem találtam a kínálatunkban. Milyen stílust keresel?',
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      missingExactMatch: true,
      userMessage: 'vízibiciklit keresek',
    })
    const apologyCount = guarded.split('Sajnos pontosan').length - 1
    expect(apologyCount).toBe(1)
    expect(guarded.indexOf('1. Asztalra akasztható kulcskampó-készlet')).toBeGreaterThan(
      guarded.indexOf('Sajnos pontosan')
    )
    expect(guarded.indexOf('Milyen stílust keresel?')).toBeGreaterThan(
      guarded.indexOf('3. Akváriumi növénytartó peremre')
    )
  })

  it('a pontos „Szalvéta tartó – körök” név megmarad, a gondolatjel nem vágja ketté', () => {
    const recommendation = enforceChatReplyProductNames({
      text: [
        'Ezeket tudom mutatni:',
        '1. Növény kötöző',
        '2. Szalvéta tartó – körök',
        '3. Kábel rendező klipsz',
      ].join('\n'),
      allowedProducts: NAPKIN_CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: true,
      userMessage: 'Ajándékot keresek',
    })
    expect(recommendation).toContain('Szalvéta tartó – körök')
    expect(recommendation).toContain('1. Növény kötöző')
    expect(recommendation).toContain('2. Szalvéta tartó – körök')
    expect(recommendation).toContain('3. Kábel rendező klipsz')

    const exact = 'A Szalvéta tartó – körök készleten van, a kártyáról a kosárba teheted.'
    expect(
      enforceChatReplyProductNames({
        text: exact,
        allowedProducts: NAPKIN_CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
        recommendationRequest: false,
      })
    ).toBe(exact)
    expect(chatReplyNamesDisallowedProduct(exact, NAPKIN_CARDS, CATALOG_NAMES)).toBe(false)
  })

  it('lámpás válasz szállítási listával egyéb kérdésnél megmarad', () => {
    const text = [
      'Az Asztali lámpa jó választás olvasáshoz.',
      'Szállítási lehetőségek:',
      '- FOXPOST',
      '- GLS',
      '- MPL',
      'A díjat a pénztárnál látod.',
    ].join('\n')
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: LAMP_CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
        recommendationRequest: false,
      })
    ).toBe(text)
  })

  it('a „Kosárba teszem” gombra utaló válasz egyéb kérdésnél megmarad', () => {
    const text = 'Ha szeretnéd, kattints a „Kosárba teszem” gombra.'
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: LAMP_CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
        recommendationRequest: false,
      })
    ).toBe(text)
  })

  it('az angol lámpás válasz, amely így kezdődik: If you’re looking for a lamp, megmarad', () => {
    const text =
      "If you're looking for a lamp, the Desk lamp is a simple choice for a desk. You can open the card below for details."
    expect(text.startsWith("If you're looking for a lamp")).toBe(true)
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: LAMP_CARDS_EN,
        catalogNames: CATALOG_NAMES,
        locale: 'en',
        recommendationRequest: false,
      })
    ).toBe(text)
    expect(en.ai.giftRecommend).not.toBe(text)
  })

  it('egyéb kérdésnél idegen pontos katalógusnév cserét vált ki', () => {
    const text = 'Helyette javaslom az Asztali lámpa terméket.'
    expect(chatReplyNamesDisallowedProduct(text, CARDS, CATALOG_NAMES)).toBe(true)
    const guarded = enforceChatReplyProductNames({
      text,
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
      recommendationRequest: false,
    })
    expect(guarded).toContain(CARDS[0].name)
    expect(guarded).not.toContain('Asztali lámpa')
  })

  it('kártya nélkül nem írja át a lemondó vagy panaszválaszt', () => {
    const cancel = 'A rendelés lemondásához írd meg a rendelésazonosítót.'
    expect(
      enforceChatReplyProductNames({
        text: cancel,
        allowedProducts: [],
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
        recommendationRequest: false,
      })
    ).toBe(cancel)
  })

  it('az ajánláskérés felismerése a böngészést, a helyette-kört és a hiányzó találatot is fedi', () => {
    expect(isChatRecommendationTurn({ matchKind: 'catalog_browse' })).toBe(true)
    expect(isChatRecommendationTurn({ matchKind: 'alternatives', missingExactMatch: true })).toBe(
      true
    )
    expect(isChatRecommendationTurn({ giftOrRecommendationQuery: true, matchKind: 'keyword' })).toBe(
      true
    )
    expect(isChatRecommendationTurn({ matchKind: 'keyword' })).toBe(false)
  })
})
