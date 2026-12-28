/**
 * A chatválasz csak a visszaadott termékkártyák pontos neveit írhatja.
 * A kötőjeles katalógusnév (pl. „Szalvéta tartó – körök”) egy név marad,
 * nem vágjuk ketté a gondolatjelnél.
 */

import { getTranslations, t } from '@/i18n/translations'
import type { Locale } from '@/i18n/locales'
import type { ChatRecommendedProduct } from '@/lib/chat-product-search'

function stripListDecorations(value: string): string {
  return value
    .replace(/\*\*/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ' ')
    .replace(/[\u2600-\u27BF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripTrailingPrice(value: string): string {
  return value.replace(/\s+\d[\d\s.,]*\s*(Ft|HUF|€|EUR)\b.*$/i, '').trim()
}

function normalizeName(value: string): string {
  return stripTrailingPrice(stripListDecorations(value)).toLowerCase()
}

function allowedNameList(products: Array<{ name: string }>): string[] {
  return [...new Set(products.map((p) => p.name.trim()).filter(Boolean))]
}

function candidateUsesExactAllowedName(candidate: string, allowedNames: string[]): boolean {
  const normalized = normalizeName(candidate)
  if (!normalized) return false
  return allowedNames.some((name) => {
    const allowed = normalizeName(name)
    if (!allowed) return false
    if (normalized === allowed) return true
    return (
      normalized.startsWith(`${allowed} `) ||
      normalized.startsWith(`${allowed},`) ||
      normalized.startsWith(`${allowed}.`) ||
      normalized.startsWith(`${allowed}:`)
    )
  })
}

/** Számozott / felsorolásos tételek és idézett nevek. A gondolatjel a név része marad. */
export function extractChatReplyProductCandidates(text: string): string[] {
  const candidates: string[] = []
  for (const line of text.split('\n')) {
    const listed = line.match(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/)
    if (listed?.[1]) {
      const name = stripTrailingPrice(stripListDecorations(listed[1]))
      if (name) candidates.push(name)
    }
  }

  const quoteRe = /[„"«]([^”"»]{4,120})[”"»]/g
  let quote: RegExpExecArray | null
  while ((quote = quoteRe.exec(text)) !== null) {
    const name = stripTrailingPrice(stripListDecorations(quote[1] ?? ''))
    if (name) candidates.push(name)
  }

  return candidates
}

export function chatReplyNamesDisallowedProduct(
  text: string,
  allowedProducts: Array<{ name: string }>
): boolean {
  const allowedNames = allowedNameList(allowedProducts)
  if (allowedNames.length === 0) return false

  for (const candidate of extractChatReplyProductCandidates(text)) {
    if (!candidateUsesExactAllowedName(candidate, allowedNames)) return true
  }

  const mentionsAllowed = allowedNames.some((name) =>
    text.toLowerCase().includes(name.trim().toLowerCase())
  )
  if (mentionsAllowed) return false

  return (
    extractChatReplyProductCandidates(text).length > 0 ||
    /\b(ajánl|ajanl|recommend|íme|ime|here are|these (?:two|three|options)|lámpa|lampa|lamp)\b/i.test(
      text
    )
  )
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

export function enforceChatReplyProductNames(input: {
  text: string
  allowedProducts: ChatRecommendedProduct[]
  locale: Locale
  missingExactMatch?: boolean
}): string {
  const allowed = input.allowedProducts.slice(0, 3)
  if (allowed.length === 0) return input.text
  if (!chatReplyNamesDisallowedProduct(input.text, allowed)) return input.text
  return buildChatReplyFromRecommendedProductNames(
    allowed,
    input.locale,
    !!input.missingExactMatch
  )
}
