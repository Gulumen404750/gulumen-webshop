/**
 * Ajánláskérésnél a szerver írja a termékkártyák listáját.
 * A modell csak bevezetőt és kérdést adhat, terméknév nélkül.
 * Egyéb kérdésnél a válasz megmarad; csere csak akkor kell,
 * ha a szöveg egy csatolt kártyán kívüli katalógustermék pontos nevét tartalmazza.
 */

import { getTranslations, t } from '@/i18n/translations'
import type { Locale } from '@/i18n/locales'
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

function catalogNameList(catalogNames: string[], allowedNames: string[]): string[] {
  return [...new Set([...catalogNames, ...allowedNames].map((n) => n.trim()).filter(Boolean))]
}

function textContainsCatalogNameSubstring(text: string, names: string[]): boolean {
  const hay = text.toLowerCase()
  return names.some((name) => {
    const needle = name.trim().toLowerCase()
    return needle.length >= MIN_CATALOG_NAME_LENGTH && hay.includes(needle)
  })
}

const GENERIC_RECOMMEND_OBJECTS = new Set(
  [
    'kinalatbol',
    'kinalatot',
    'kartyakat',
    'kartyat',
    'listat',
    'ezeket',
    'azokat',
    'alabbiakat',
    'kovetkezoket',
    'these',
    'them',
    'the cards',
    'the list',
  ].map((value) => value.toLowerCase())
)

function asciiSnippet(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function stripKnownNames(text: string, names: string[]): string {
  let out = text
  const sorted = [...names].map((name) => name.trim()).filter(Boolean).sort((a, b) => b.length - a.length)
  for (const name of sorted) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    out = out.replace(new RegExp(escaped, 'ig'), ' ')
  }
  return out.replace(/\s+/g, ' ').trim()
}

function hasMidSentenceProperName(text: string): boolean {
  const sentences = text.split(/(?<=[.!?])\s+|\n/)
  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/).filter(Boolean)
    for (let i = 1; i < words.length; i += 1) {
      const token = words[i].replace(/^[^0-9A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüűÄÖÜäöüßȘȚĂÂÎșțăâî-]+/, '').replace(
        /[^0-9A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüűÄÖÜäöüßȘȚĂÂÎșțăâî-]+$/,
        ''
      )
      if (token.length >= 3 && /^[A-ZÁÉÍÓÖŐÚÜŰÄÖÜȘȚĂÂÎ]/.test(token)) return true
    }
  }
  return false
}

function recommendVerbNamesObject(text: string): boolean {
  const match = text.match(
    /\b(?:ajánlom|ajanlom|javaslom|ajánlok|ajanlok|recommend(?:ing)?|i suggest)\s+(?:a|az|the)\s+([^,.!?]+)/i
  )
  const phrase = match?.[1]?.trim()
  if (!phrase) return false
  const normalized = asciiSnippet(phrase)
  if (GENERIC_RECOMMEND_OBJECTS.has(normalized)) return false
  if ([...GENERIC_RECOMMEND_OBJECTS].some((generic) => normalized === generic || normalized.startsWith(`${generic} `))) {
    return false
  }
  return phrase.split(/\s+/).filter(Boolean).length >= 1
}

function snippetNamesProductInProse(text: string, names: string[]): boolean {
  const remainder = stripKnownNames(text, names)
  if (!remainder) return false
  if (hasMidSentenceProperName(remainder)) return true
  return recommendVerbNamesObject(remainder)
}

function isUnsafeRecommendationSnippet(text: string, names: string[]): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (hasListMarkup(trimmed) || hasBoldText(trimmed) || hasQuotedSpan(trimmed)) return true
  if (textContainsCatalogNameSubstring(trimmed, names)) return true
  return snippetNamesProductInProse(trimmed, names)
}

function hasListMarkup(text: string): boolean {
  return text.split('\n').some((line) => /^\s*(?:\d+[.)]|[-*•])\s+\S/.test(line))
}

function hasBoldText(text: string): boolean {
  return /\*\*[^*]+\*\*/.test(text) || /__[^_]+__/.test(text)
}

function hasQuotedSpan(text: string): boolean {
  return /[„"«][^”"»]{2,}[”"»]/.test(text)
}

function isListLine(line: string): boolean {
  return /^\s*(?:\d+[.)]|[-*•])\s+\S/.test(line)
}

function splitRecommendationText(text: string): { intro: string; question: string } {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const introLines: string[] = []
  const afterLines: string[] = []
  let seenList = false
  for (const line of lines) {
    if (isListLine(line)) {
      seenList = true
      continue
    }
    if (!seenList) introLines.push(line)
    else afterLines.push(line)
  }

  let intro = (seenList ? introLines.join('\n') : text).trim()
  let trailing = (seenList ? afterLines.join('\n') : '').trim()

  const takeQuestion = (value: string): { rest: string; question: string } => {
    const trimmed = value.trim()
    if (!trimmed) return { rest: '', question: '' }
    const parts = trimmed.split(/(?<=[.!])\s+/)
    const last = parts[parts.length - 1]?.trim() ?? ''
    if (!last.endsWith('?')) return { rest: trimmed, question: '' }
    return { rest: parts.slice(0, -1).join(' ').trim(), question: last }
  }

  if (trailing) {
    const split = takeQuestion(trailing)
    trailing = split.rest
    if (split.question) return { intro, question: split.question }
  }

  const introSplit = takeQuestion(intro)
  return { intro: introSplit.rest, question: introSplit.question }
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

function buildRecommendationReplyFromModelText(input: {
  text: string
  products: ChatRecommendedProduct[]
  catalogNames: string[]
  locale: Locale
  missingExactMatch: boolean
}): string {
  const dict = getTranslations(input.locale)
  const names = formatChatRecommendedProductNames(input.products)
  const allowedNames = allowedNameList(input.products)
  const knownNames = catalogNameList(input.catalogNames, allowedNames)
  const { intro, question } = splitRecommendationText(input.text)

  const introUnsafe = isUnsafeRecommendationSnippet(intro, knownNames)
  const questionUnsafe = isUnsafeRecommendationSnippet(question, knownNames)
  const safeIntro = introUnsafe ? '' : intro.trim()
  const safeQuestion = questionUnsafe ? '' : question.trim()

  const finalIntro =
    safeIntro ||
    (input.missingExactMatch
      ? t(dict, 'ai.missingProductWithAlternatives')
      : t(dict, 'ai.giftRecommend'))

  if (input.missingExactMatch) {
    return safeQuestion ? `${finalIntro}\n${names}\n\n${safeQuestion}` : `${finalIntro}\n${names}`
  }

  const finalQuestion = safeQuestion || t(dict, 'ai.giftRecommendQuestion')
  return `${finalIntro}\n${names}\n\n${finalQuestion}`
}

/**
 * Ajánláskérésnél a kártyákból ír listát.
 * Egyéb kérdésnél csak idegen, pontos katalógusnév esetén cserél.
 */
export function enforceChatReplyProductNames(input: {
  text: string
  allowedProducts: ChatRecommendedProduct[]
  catalogNames?: string[]
  locale: Locale
  missingExactMatch?: boolean
  recommendationRequest?: boolean
}): string {
  const allowed = input.allowedProducts.slice(0, 3)
  if (allowed.length === 0) return input.text

  const recommendationRequest =
    !!input.recommendationRequest || !!input.missingExactMatch

  if (recommendationRequest) {
    return buildRecommendationReplyFromModelText({
      text: input.text,
      products: allowed,
      catalogNames: input.catalogNames ?? [],
      locale: input.locale,
      missingExactMatch: !!input.missingExactMatch,
    })
  }

  if (!chatReplyNamesDisallowedProduct(input.text, allowed, input.catalogNames ?? [])) {
    return input.text
  }
  return buildChatReplyFromRecommendedProductNames(
    allowed,
    input.locale,
    !!input.missingExactMatch
  )
}
