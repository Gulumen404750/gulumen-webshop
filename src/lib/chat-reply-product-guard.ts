/**
 * Ajánláskérésnél a szerver írja a bevezetőt, a termékkártyák listáját és a kérdést.
 * A modell szövegét ajánláskor nem szűrjük szavas tiltólistával: nem használjuk.
 * Egyéb kérdésnél a válasz megmarad; csere csak akkor kell,
 * ha a szöveg egy csatolt kártyán kívüli katalógustermék pontos nevét tartalmazza.
 */

import { getTranslations, t } from '@/i18n/translations'
import type { Locale } from '@/i18n/locales'
import { isEmpathicGiftAsk, mentionsShipping } from '@/lib/chat-message-intent'
import type { ChatRecommendedProduct } from '@/lib/chat-product-search'

const MIN_CATALOG_NAME_LENGTH = 4

function isNameChar(ch: string): boolean {
  return /[0-9A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüűÄÖÜäöüßȘȚĂÂÎșțăâî-]/.test(ch)
}

function allowedNameList(products: Array<{ name: string }>): string[] {
  return [...new Set(products.map((p) => p.name.trim()).filter(Boolean))]
}

function findExactNameSpans(text: string, name: string): Array<{ start: number; end: number }> {
  const trimmed = name.trim()
  if (trimmed.length < MIN_CATALOG_NAME_LENGTH) return []
  const hay = text.toLowerCase()
  const needle = trimmed.toLowerCase()
  const spans: Array<{ start: number; end: number }> = []
  let from = 0
  while (from <= hay.length - needle.length) {
    const idx = hay.indexOf(needle, from)
    if (idx < 0) break
    const before = idx === 0 ? '' : hay.charAt(idx - 1)
    const after = idx + needle.length >= hay.length ? '' : hay.charAt(idx + needle.length)
    if (!isNameChar(before) && !isNameChar(after)) {
      spans.push({ start: idx, end: idx + needle.length })
    }
    from = idx + 1
  }
  return spans
}

function spanCoveredByAllowed(
  span: { start: number; end: number },
  allowedSpans: Array<{ start: number; end: number }>
): boolean {
  return allowedSpans.some((allowed) => span.start >= allowed.start && span.end <= allowed.end)
}

function asciiMessage(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function pickVariant(seed: string, variants: string[]): string {
  if (variants.length === 0) return ''
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return variants[hash % variants.length] ?? variants[0]
}

function isInsteadRecommendationAsk(message: string): boolean {
  return /\b(helyette|helyett|instead|stattdessen|in loc|something else)\b/.test(asciiMessage(message))
}

function recommendationIntro(
  locale: Locale,
  userMessage: string,
  missingExactMatch: boolean
): string {
  const dict = getTranslations(locale)
  if (missingExactMatch) return t(dict, 'ai.missingProductWithAlternatives')
  if (isEmpathicGiftAsk(userMessage)) {
    if (locale === 'en') {
      return pickVariant(userMessage, [
        "I'm sorry it's been hard to find something. Here are a few ideas from our current range:",
        "Let's look together. These pieces from the current range may help:",
      ])
    }
    if (locale === 'de') {
      return pickVariant(userMessage, [
        'Tut mir leid, dass die Auswahl schwer war. Hier sind ein paar Ideen aus dem aktuellen Sortiment:',
        'Schauen wir gemeinsam. Diese Stücke aus dem aktuellen Sortiment können helfen:',
      ])
    }
    if (locale === 'ro') {
      return pickVariant(userMessage, [
        'Îmi pare rău că a fost greu să găsești ceva. Iată câteva idei din oferta actuală:',
        'Hai să ne uităm împreună. Aceste piese din oferta actuală pot ajuta:',
      ])
    }
    return pickVariant(userMessage, [
      'Sajnálom, hogy nehéz volt választani. Nézzük meg együtt ezeket a kínálatból:',
      'Értem, hogy eleged van a keresésből. Ezeket tudom mutatni a jelenlegi kínálatból:',
    ])
  }
  if (isInsteadRecommendationAsk(userMessage)) {
    if (locale === 'en') return 'Here are a few other ideas from our current range:'
    if (locale === 'de') return 'Hier sind ein paar andere Ideen aus dem aktuellen Sortiment:'
    if (locale === 'ro') return 'Iată câteva alte idei din oferta actuală:'
    return 'Helyette ezeket tudom mutatni a jelenlegi kínálatból:'
  }
  if (locale === 'en') {
    return pickVariant(userMessage, [
      t(dict, 'ai.giftRecommend'),
      'Here are a few ideas I can show from our current range:',
    ])
  }
  if (locale === 'de') {
    return pickVariant(userMessage, [
      t(dict, 'ai.giftRecommend'),
      'Hier sind ein paar Ideen aus dem aktuellen Sortiment:',
    ])
  }
  if (locale === 'ro') {
    return pickVariant(userMessage, [
      t(dict, 'ai.giftRecommend'),
      'Iată câteva idei din oferta actuală:',
    ])
  }
  return pickVariant(userMessage, [
    t(dict, 'ai.giftRecommend'),
    'Ezeket tudom mutatni a jelenlegi kínálatból:',
    'Szívesen segítek választani. Íme néhány ötlet a kínálatból:',
  ])
}

/** Kulcsszavas találat: a lista valódi találat, nem ajándékötlet. */
function buildFoundProductsReply(products: ChatRecommendedProduct[], locale: Locale): string {
  const names = formatChatRecommendedProductNames(products)
  if (locale === 'en') return `Here is what I found in our range:\n${names}\n\nIs this what you had in mind?`
  if (locale === 'de') return `Das habe ich in unserem Sortiment gefunden:\n${names}\n\nMeinst du so etwas?`
  if (locale === 'ro') return `Iată ce am găsit în oferta noastră:\n${names}\n\nLa așa ceva te gândeai?`
  return `Ezt találtam a kínálatunkban:\n${names}\n\nErre gondoltál?`
}

function recommendationQuestion(locale: Locale, userMessage: string, missingExactMatch: boolean): string {
  const dict = getTranslations(locale)
  if (missingExactMatch) {
    if (locale === 'en') return 'What style are you looking for?'
    if (locale === 'de') return 'Welchen Stil suchst du?'
    if (locale === 'ro') return 'Ce stil cauți?'
    return 'Milyen stílust keresel?'
  }
  return t(dict, 'ai.giftRecommendQuestion')
}

export function isChatRecommendationTurn(input: {
  matchKind?: string | null
  missingExactMatch?: boolean
  giftOrRecommendationQuery?: boolean
}): boolean {
  if (input.missingExactMatch) return true
  if (input.matchKind === 'catalog_browse' || input.matchKind === 'alternatives') return true
  return !!input.giftOrRecommendationQuery
}

/** Igaz, ha a válasz egy csatolt kártyán kívüli katalógustermék pontos nevét tartalmazza. */
export function chatReplyNamesDisallowedProduct(
  text: string,
  allowedProducts: Array<{ name: string }>,
  catalogNames: string[] = []
): boolean {
  const allowedNames = allowedNameList(allowedProducts)
  const allowedSpans = allowedNames.flatMap((name) => findExactNameSpans(text, name))
  const otherCatalogNames = [...new Set(catalogNames.map((n) => n.trim()).filter(Boolean))]
    .filter((name) => !allowedNames.some((allowed) => allowed.toLowerCase() === name.toLowerCase()))
    .sort((a, b) => b.length - a.length)

  for (const name of otherCatalogNames) {
    const spans = findExactNameSpans(text, name)
    if (spans.some((span) => !spanCoveredByAllowed(span, allowedSpans))) {
      return true
    }
  }
  return false
}

export function formatChatRecommendedProductNames(products: Array<{ name: string }>): string {
  return products
    .slice(0, 3)
    .map((p, i) => `${i + 1}. ${p.name}`)
    .join('\n')
}

export function buildChatReplyFromRecommendedProductNames(
  products: ChatRecommendedProduct[],
  locale: Locale,
  missingExactMatch = false
): string {
  const dict = getTranslations(locale)
  const names = formatChatRecommendedProductNames(products)
  if (missingExactMatch) {
    return `${t(dict, 'ai.missingProductWithAlternatives')}\n${names}`
  }
  return `${t(dict, 'ai.giftRecommend')}\n${names}\n\n${t(dict, 'ai.giftRecommendQuestion')}`
}

function buildServerRecommendationReply(input: {
  products: ChatRecommendedProduct[]
  locale: Locale
  missingExactMatch: boolean
  userMessage: string
  shippingText?: string
}): string {
  const names = formatChatRecommendedProductNames(input.products)
  const intro = recommendationIntro(input.locale, input.userMessage, input.missingExactMatch)
  const question = recommendationQuestion(input.locale, input.userMessage, input.missingExactMatch)
  const body = `${intro}\n${names}\n\n${question}`
  if (input.shippingText?.trim() && mentionsShipping(input.userMessage)) {
    return `${body}\n\n${input.shippingText.trim()}`
  }
  return body
}

/**
 * Ajánláskérésnél a szerver írja a bevezetőt, a listát és a kérdést.
 * Egyéb kérdésnél csak idegen, pontos katalógusnév esetén cserél.
 */
export function enforceChatReplyProductNames(input: {
  text: string
  allowedProducts: ChatRecommendedProduct[]
  catalogNames?: string[]
  locale: Locale
  missingExactMatch?: boolean
  recommendationRequest?: boolean
  /** Kulcsszavas termékkeresés: a felsorolást itt is a szerver írja. */
  productListRequest?: boolean
  userMessage?: string
  shippingText?: string
}): string {
  const allowed = input.allowedProducts.slice(0, 3)
  if (allowed.length === 0) return input.text

  const recommendationRequest = !!input.recommendationRequest || !!input.missingExactMatch

  if (recommendationRequest) {
    return buildServerRecommendationReply({
      products: allowed,
      locale: input.locale,
      missingExactMatch: !!input.missingExactMatch,
      userMessage: input.userMessage ?? '',
      shippingText: input.shippingText,
    })
  }

  if (input.productListRequest) return buildFoundProductsReply(allowed, input.locale)

  if (!chatReplyNamesDisallowedProduct(input.text, allowed, input.catalogNames ?? [])) {
    return input.text
  }
  return buildChatReplyFromRecommendedProductNames(
    allowed,
    input.locale,
    !!input.missingExactMatch
  )
}
