import { describe, expect, it } from 'vitest'
import {
  isEmpathicGiftAsk,
  isFrustratedWithoutProduct,
  isOnlyNothingFound,
  isProductListAsk,
  isShippingFeeQuestion,
  mentionsReturnOrRefund,
  mentionsShipping,
} from './chat-message-intent'
import {
  buildSupportFallbackReply,
  extractChatOrderId,
  isCrisisDistressMessage,
  isShopComplaintMessage,
  resolveChatSupportTurnKind,
  shouldSuppressProductCards,
} from './chat-conversation-mode'
import {
  extractSearchKeywords,
  isGiftOrRecommendationQuery,
  isNonProductChatQuestion,
  isOwnOrderStatusQuestion,
} from './chat-product-search'
import { enforceChatReplyProductNames } from './chat-reply-product-guard'
import { buildShippingFeeReply, hasUnknownShippingAmount } from './chat-shipping-answer'
import { mergeFreeShippingRules } from './shipping/free-shipping-settings'

describe('chat üzenetfelismerők (#17, 2026-12-28 átnézés)', () => {
  it('együttérző ajándékajánlás csak megajándékozottal', () => {
    for (const message of [
      'Elegem van, nem találok semmit az asszonynak',
      'Nem találok semmit anyukámnak',
      'Nem találok semmit a feleségemnek karácsonyra',
      "I can't find anything for my wife",
    ]) {
      expect(isEmpathicGiftAsk(message), message).toBe(true)
      expect(isGiftOrRecommendationQuery(message), message).toBe(true)
    }
    for (const message of [
      'Nem találok semmit a lámpák között',
      'Elegem van ebből a webshopból',
      'Nem találok semmit',
    ]) {
      expect(isEmpathicGiftAsk(message), message).toBe(false)
      expect(isGiftOrRecommendationQuery(message), message).toBe(false)
    }
  })

  it('bosszúságra kérdez, kártya nélkül, a lámpakeresés keresés marad', () => {
    for (const message of ['Elegem van ebből a webshopból', 'Nem találok semmit']) {
      expect(resolveChatSupportTurnKind(message), message).toBe('frustration')
      expect(shouldSuppressProductCards(message), message).toBe(true)
      const reply = buildSupportFallbackReply({
        kind: 'frustration',
        message,
        locale: 'hu',
        countryCode: null,
      })
      expect(reply?.match(/\?/g), message).toHaveLength(1)
    }
    expect(isOnlyNothingFound('Nem találok semmit')).toBe(true)
    expect(isFrustratedWithoutProduct('Elegem van, nem találok semmit a lámpák között')).toBe(false)
    expect(resolveChatSupportTurnKind('Nem találok semmit a lámpák között')).toBe('shop')
    expect(isCrisisDistressMessage('Elegem van az életemből')).toBe(true)
  })

  it('a „hol tartsam” nem rendelésállapot, a „hol tart” igen', () => {
    expect(isOwnOrderStatusQuestion('Hol tartsam a kulcsaimat? Mit ajánlasz?')).toBe(false)
    expect(isOwnOrderStatusQuestion('Hol tart a rendelésem?')).toBe(true)
    expect(isOwnOrderStatusQuestion('Hol tartotok a csomagommal?')).toBe(true)
  })

  it('a GUL- termékkód nem rendelésazonosító', () => {
    expect(extractChatOrderId('Hol van a GUL-0566 termék?')).toBeNull()
    expect(isOwnOrderStatusQuestion('Hol van a GUL-0566 termék?')).toBe(false)
    expect(extractChatOrderId('GUL-0566, rendelés: GM-12345')).toBe('GM-12345')
  })

  it('a törött áru panasz, a panaszkodó anya és a régi törött tartó nem', () => {
    for (const message of [
      'Törött a váza, amit küldtek',
      'Törött vázát kaptam',
      'Eltört a lámpa szállítás közben',
      'Sérülten érkezett a csomagom',
      'The gift arrived broken',
    ]) {
      expect(isShopComplaintMessage(message), message).toBe(true)
    }
    for (const message of [
      'Anyám mindig panaszkodik, hogy nincs hová tennie a kanalat, mit adjak neki?',
      'My wife has a broken phone stand, what gift do you recommend?',
    ]) {
      expect(isShopComplaintMessage(message), message).toBe(false)
      expect(isGiftOrRecommendationQuery(message), message).toBe(true)
    }
  })

  it('ajándék és szállítás együtt ajánlás, visszaküldésnél nincs kártya', () => {
    for (const message of [
      'Ajándékot keresek, mennyi a kiszállítás?',
      'Ich suche ein Geschenk, was kostet die Lieferung?',
    ]) {
      expect(mentionsShipping(message), message).toBe(true)
      expect(isNonProductChatQuestion(message), message).toBe(false)
    }
    for (const message of [
      'Az ajándékot vissza szeretném küldeni, ki fizeti a szállítást?',
      'Visszatérítést kérek az ajándékra, a szállítást is visszakapom?',
    ]) {
      expect(mentionsReturnOrRefund(message), message).toBe(true)
      expect(isNonProductChatQuestion(message), message).toBe(true)
    }
    expect(isNonProductChatQuestion('Mennyi a kiszállítás?')).toBe(true)
  })

  it('a töltelékszavak ékezet nélkül sem lesznek kulcsszavak', () => {
    for (const message of [
      'Nem találok semmit a lámpák között',
      'nem talalok semmit a lampak kozott',
      'Kérek egy lámpát',
      'kerek egy lampat',
    ]) {
      const keywords = extractSearchKeywords(message)
      expect(keywords.length, message).toBeGreaterThan(0)
      expect(keywords.every((k) => /^l[aá]mp/.test(k)), `${message}: ${keywords}`).toBe(true)
    }
  })

  it('termékkeresésnél a szerver írja a listát, részletkérdésnél a modell válasza marad', () => {
    for (const message of ['Nem találok semmit a lámpák között', 'Kérek egy lámpát', 'lampat keresek', 'asztali lámpa']) {
      expect(isProductListAsk(message), message).toBe(true)
    }
    for (const message of ['Miből készül ez a lámpa?', 'Mekkora a lámpa?', 'Mennyibe kerül a lámpa?']) {
      expect(isProductListAsk(message), message).toBe(false)
    }
    const allowedProducts = [{ name: 'Asztali lámpa' }] as Parameters<
      typeof enforceChatReplyProductNames
    >[0]['allowedProducts']
    const text = '1. Fali lámpa\n2. LED lámpa szett'
    const listed = enforceChatReplyProductNames({ text, allowedProducts, locale: 'hu', productListRequest: true })
    expect(listed).toContain('1. Asztali lámpa')
    expect(listed).not.toMatch(/Fali|LED/)
    const detail = 'PLA anyagból készül.'
    expect(enforceChatReplyProductNames({ text: detail, allowedProducts, locale: 'hu' })).toBe(detail)
  })

  it('a szállítási díj a pénztár szabályaiból jön', () => {
    for (const message of ['Mennyi a szállítás?', 'mennyi a szallitas', 'Mennyibe kerül a kiszállítás?', 'szállítási költség', 'How much is shipping?', 'Was kostet der Versand?']) {
      expect(isShippingFeeQuestion(message), message).toBe(true)
    }
    for (const message of ['Mennyi idő a szállítás?', 'Szállítotok Ausztriába?', 'Mennyi a lámpa ára?', 'Az ajándékot visszaküldeném, mennyi a szállítás?']) {
      expect(isShippingFeeQuestion(message), message).toBe(false)
    }
    const rules = mergeFreeShippingRules({
      shop: { baseShippingFeeHuf: 1490, byCountry: { HU: { thresholdHuf: 25000 } } },
    })
    const reply = buildShippingFeeReply({ locale: 'hu', rate: 400, rules, countryCode: 'HU' })
    expect(reply.replace(/\s/g, '')).toContain('1490Ft')
    expect(reply.replace(/\s/g, '')).toContain('25000Ft')
    expect(hasUnknownShippingAmount('25 000 Ft alatt általában 1 000 Ft körüli.', reply)).toBe(true)
    expect(hasUnknownShippingAmount('25 000 Ft felett ingyenes, alatta 1490 Ft.', reply)).toBe(false)
    expect(hasUnknownShippingAmount('Igen, 24–48 órán belül feladjuk.', reply)).toBe(false)
  })
})
