import { describe, expect, it } from 'vitest'
import hu from '@/i18n/translations/hu.json'
import {
  buildChatReplyFromRecommendedProductNames,
  chatReplyNamesDisallowedProduct,
  enforceChatReplyProductNames,
  extractChatReplyProductCandidates,
} from './chat-reply-product-names'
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
  product('p-plant', 'Növény kötöző'),
  product('p-napkin', 'Szalvéta tartó – körök'),
  product('p-cable', 'Kábel rendező klipsz'),
]

describe('chat válasz termékkártya-név', () => {
  it('a kötőjeles kártyanevet egyben tartja, nem vágja a gondolatjelnél', () => {
    const text = [
      'Ezeket tudom mutatni:',
      '1. Növény kötöző',
      '2. Szalvéta tartó – körök',
      '3. Kábel rendező klipsz',
    ].join('\n')
    expect(extractChatReplyProductCandidates(text)).toEqual([
      'Növény kötöző',
      'Szalvéta tartó – körök',
      'Kábel rendező klipsz',
    ])
    expect(chatReplyNamesDisallowedProduct(text, CARDS)).toBe(false)
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: CARDS,
        locale: 'hu',
      })
    ).toBe(text)
  })

  it('a kitalált lámpaneveket a kártyák valódi neveire cseréli', () => {
    const hallucinated = [
      'Íróasztalra ezeket ajánlom:',
      '1. Asztali LED lámpa',
      '2. Állítható karos lámpa',
    ].join('\n')
    expect(chatReplyNamesDisallowedProduct(hallucinated, CARDS)).toBe(true)
    const guarded = enforceChatReplyProductNames({
      text: hallucinated,
      allowedProducts: CARDS,
      locale: 'hu',
      missingExactMatch: true,
    })
    expect(guarded).toBe(buildChatReplyFromRecommendedProductNames(CARDS, 'hu', true))
    expect(guarded).toContain('Növény kötöző')
    expect(guarded).toContain('Szalvéta tartó – körök')
    expect(guarded).toContain('Kábel rendező klipsz')
    expect(guarded).not.toContain('Asztali LED lámpa')
    expect(guarded).not.toContain('Állítható karos lámpa')
    expect(guarded).toContain(hu.ai.missingProductWithAlternatives)
  })

  it('kártya nélkül nem írja át a választ', () => {
    const text = 'Írd meg a rendelésazonosítót.'
    expect(
      enforceChatReplyProductNames({
        text,
        allowedProducts: [],
        locale: 'hu',
      })
    ).toBe(text)
  })
})
