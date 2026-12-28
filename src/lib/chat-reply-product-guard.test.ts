import { describe, expect, it } from 'vitest'
import hu from '@/i18n/translations/hu.json'
import {
  buildChatReplyFromRecommendedProductNames,
  chatReplyNamesDisallowedProduct,
  enforceChatReplyProductNames,
  extractChatReplyProductCandidates,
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

const CATALOG_NAMES = [
  ...CARDS.map((p) => p.name),
  'Asztali lámpa',
  'Geometrikus váza',
  'Dekoratív falikép',
]

describe('chat válasz terméknév-ellenőrzés', () => {
  it('a pontos kártyaneveket tartalmazó lista maradhat', () => {
    const text = [
      'Íme néhány ötlet:',
      '1. ✨ Asztalra akasztható kulcskampó-készlet – praktikus.',
      '2. 🏠 Voronoj-mintás zsebkendőtartó – dekor.',
      '3. 💚 Akváriumi növénytartó peremre – ajándéknak.',
    ].join('\n')
    expect(chatReplyNamesDisallowedProduct(text, CARDS, CATALOG_NAMES)).toBe(false)
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
      })
    ).toBe(text)
  })

  it('a kitalált listaneveket a kártyák valódi neveire cseréli', () => {
    const hallucinated = [
      'Szívesen adok mást:',
      '1. Dekoratív falikép',
      '2. Személyre szabható bögre',
      '3. Kényelmes pléd',
    ].join('\n')
    expect(extractChatReplyProductCandidates(hallucinated)).toEqual([
      'Dekoratív falikép',
      'Személyre szabható bögre',
      'Kényelmes pléd',
    ])
    expect(chatReplyNamesDisallowedProduct(hallucinated, CARDS, CATALOG_NAMES)).toBe(true)
    const guarded = enforceChatReplyProductNames({
      text: hallucinated,
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
    })
    expect(guarded).toBe(buildChatReplyFromRecommendedProductNames(CARDS, 'hu'))
    expect(guarded).toContain('Asztalra akasztható kulcskampó-készlet')
    expect(guarded).toContain('Voronoj-mintás zsebkendőtartó')
    expect(guarded).toContain('Akváriumi növénytartó peremre')
    expect(guarded).not.toContain('Dekoratív falikép')
    expect(guarded).not.toContain('Személyre szabható bögre')
    expect(guarded).not.toContain('Kényelmes pléd')
    expect(guarded).toContain(hu.ai.giftRecommend)
  })

  it('más katalógustermék említése is cserét vált ki', () => {
    const text = 'Helyette javaslom az Asztali lámpa terméket.'
    expect(chatReplyNamesDisallowedProduct(text, CARDS, CATALOG_NAMES)).toBe(true)
    const guarded = enforceChatReplyProductNames({
      text,
      allowedProducts: CARDS,
      catalogNames: CATALOG_NAMES,
      locale: 'hu',
    })
    expect(guarded).toContain(CARDS[0].name)
    expect(guarded).not.toContain('Asztali lámpa')
  })

  it('nem pontos, rövidített név a listában cserét vált ki', () => {
    const text = '1. kulcskampó\n2. zsebkendőtartó\n3. növénytartó'
    expect(chatReplyNamesDisallowedProduct(text, CARDS, CATALOG_NAMES)).toBe(true)
  })

  it('terméknév nélküli udvarias válasz megmarad, ha vannak kártyák', () => {
    const text = 'Szívesen segítek ajándékot választani a kínálatból.'
    expect(chatReplyNamesDisallowedProduct(text, CARDS, CATALOG_NAMES)).toBe(false)
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: CARDS,
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
      })
    ).toBe(text)
  })

  it('kártya nélkül nem írja át a lemondó vagy panaszválaszt', () => {
    const cancel = 'A rendelés lemondásához írd meg a rendelésazonosítót.'
    expect(
      enforceChatReplyProductNames({
        text: cancel,
        allowedProducts: [],
        catalogNames: CATALOG_NAMES,
        locale: 'hu',
      })
    ).toBe(cancel)
  })
})
