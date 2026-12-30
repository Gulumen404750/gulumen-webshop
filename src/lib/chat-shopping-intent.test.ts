import { describe, expect, it } from 'vitest'
import { isProductSearchQuery, shouldConsultPriorChatMessages, isReferringToPriorProductRecommendation } from './chat-product-search'
import { isContextualProductQuestion, isCatalogPropertyFollowUp } from './chat-shopping-intent'
import { getResponse, neutralChatFallback, neutralChatGreeting } from './ai-assistant'

describe('product discovery requires current shopping intent', () => {
  it.each([
    'Szia, hogy vagy ma?',
    'Csak beszélgetni akarok veled.',
    'Szeretnék beszélni a termékekről.',
    'Ma nem kérek valami terméket, csak beszélgetni szeretnék.',
    'Ne ajánlj terméket!',
    'Nem kértem termékeket, csak egy kérdésem volt.',
    'Beszéljünk inkább a lámpákról.',
    'Miért olyan szép a karácsony?',
    'Születésnapom van ma.',
    'Kaptam egy ajándékot.',
    'A nappaliban van egy asztali lámpa.',
    'Hogyan javítsak meg egy lámpát?',
    'Mit ajánlasz vacsorára?',
    'Munkát keresek.',
    'Mit gondolsz a termékekről?',
    'Hogyan működik a webshopotok?',
    'Nem tetszik, hogy mindig terméket ajánlasz.',
    'A termékek ára nem tetszik.',
    'A webshopotokban furcsa a szöveg.',
    'The buttons in your store are strange.',
    'Szeretnék segítséget kérni a rendelésemhez.',
    'I just want to chat about gifts.',
    'Do you have time to talk?',
    'Habt ihr eine Frage?',
    'Aveți timp?',
    'Please do not recommend products.',
    'I have a lamp in my kitchen.',
    'Recommend a movie for tonight.',
    'What do you think about this lamp?',
    'I need help with my order.',
    'Hallo, wie geht es dir?',
    'Ich möchte mich über Produkte unterhalten.',
    'Keine Produktempfehlungen bitte.',
    'Ich habe eine Lampe.',
    'Wie repariere ich eine Lampe?',
    'Bună, ce faci?',
    'Nu vreau produse, doar să vorbim.',
    'Vreau să vorbim despre produse.',
    'Am primit un cadou.',
    'Am o problemă cu comanda mea.',
    'Mennyibe kerül a buszjegy?',
    'Mit tudsz adni ehljettte',
  ])('does not search or promote products for %s', (message) => {
    expect(isProductSearchQuery(message)).toBe(false)
  })

  it.each([
    'Lámpát keresek a nappaliba',
    'Szeretnék rendelni egy lámpát',
    'Szeretnék venni egy csavarhúzót',
    'I want to buy a pencil',
    'Van nálatok képkeret?',
    'Mennyibe kerül a váza?',
    'Ajánlj valamit',
    'Kérek termékajánlást',
    'Mutasd meg a termékeket',
    'Show me products',
    'Kéne egy ajándék az aszon szulinapjara',
    'Karácsonyra kellene valami',
    'ajándék a feleségemnek',
    'vízibiciklit keresek',
    'asztali lámpa',
    'Desk lamp',
    'Recommend a bag',
    'I would like to order a vase',
    'What size is the desk lamp?',
    'Do you sell vases?',
    'Do you have a desk lamp?',
    'Habt ihr Lampen?',
    'Ich suche eine Tischlampe',
    'Was kostet die Vase?',
    'Ich brauche ein Geschenk zum Geburtstag',
    'Caut o lampă de birou',
    'Aveți vaze?',
    'Cât costă vaza?',
    'Am nevoie de un cadou pentru soție',
  ])('keeps explicit shopping or factual product request %s', (message) => {
    expect(isProductSearchQuery(message)).toBe(true)
  })

  it('only carries clearly continued shopping history, not earlier topic switches', () => {
    const shopping = ['Ajándékot keresek']
    expect(shouldConsultPriorChatMessages('Mit tudsz adni ehljettte', shopping)).toBe(true)
    expect(shouldConsultPriorChatMessages('Anyának', shopping)).toBe(true)
    expect(shouldConsultPriorChatMessages('5000 Ft alatt', shopping)).toBe(true)
    expect(shouldConsultPriorChatMessages('Köszönöm!', shopping)).toBe(false)
    expect(shouldConsultPriorChatMessages('Szia!', shopping)).toBe(false)
    expect(shouldConsultPriorChatMessages('Helyette beszéljünk a fociról', shopping)).toBe(false)
    expect(shouldConsultPriorChatMessages('Mit tudsz adni ehljettte', [...shopping, 'Beszéljünk a fociról'])).toBe(false)
    expect(shouldConsultPriorChatMessages('Other topics instead', ['What do you think about lamps?'])).toBe(false)
  })

  it('only recognizes clearly referenced item selection and price questions', () => {
    expect(isReferringToPriorProductRecommendation('Ezt kérem a kosárba')).toBe(true)
    expect(isReferringToPriorProductRecommendation('Az előbbit szeretném')).toBe(true)
    expect(isReferringToPriorProductRecommendation('Ezt szeretném megbeszélni veled')).toBe(false)
    expect(isReferringToPriorProductRecommendation('Ezt mondtam az előbb')).toBe(false)
    expect(isCatalogPropertyFollowUp('Mennyibe kerül?')).toBe(true)
    expect(isCatalogPropertyFollowUp('How much is it?')).toBe(true)
    expect(isCatalogPropertyFollowUp('Mennyibe kerül a buszjegy?')).toBe(false)
    expect(isContextualProductQuestion('Van belőle kék?')).toBe(true)
    expect(isContextualProductQuestion('Mennyibe kerül a buszjegy?')).toBe(false)
  })
})

describe('neutral local fallback in all supported locales', () => {
  it.each([
    ['hu', 'Ne ajánlj terméket, csak beszélgessünk'],
    ['en', 'Do not recommend products'],
    ['de', 'Keine Produktempfehlungen'],
    ['ro', 'Nu vreau produse, doar să vorbim'],
  ] as const)('keeps a neutral response in %s without recommendation keyword fallback', (locale, message) => {
    const response = getResponse(message)
    expect(response.textKey).toBe('ai.default')
    expect(neutralChatFallback(message, locale, response.textKey)).toBeTruthy()
    expect(neutralChatGreeting(locale)).not.toMatch(/webshop|products|termék|Produkte|produse/i)
  })
  it('preserves actual support fallback and opt-in shopping', () => {
    const response = getResponse('Mikor érkezik a csomagom?')
    expect(response.textKey).toBe('ai.shipping')
    expect(neutralChatFallback('Mikor érkezik a csomagom?', 'hu', response.textKey)).toBeNull()
    expect(neutralChatFallback('Recommend a bag', 'en', 'ai.recommend')).toBeNull()
  })
})
