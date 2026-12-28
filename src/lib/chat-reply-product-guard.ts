/**
 * A chatválasz csak a keresés által visszaadott termékeket nevezheti meg,
 * és csak a katalógusbeli pontos névvel. Ha a modell más terméket listáz,
 * a szerver a kártyák valódi neveiből épített rövid választ adja vissza.
 */

import { getTranslations, t } from '@/i18n/translations'
import type { Locale } from '@/i18n/locales'
import type { ChatRecommendedProduct } from '@/lib/chat-product-search'

const MIN_CATALOG_NAME_LENGTH = 4

function stripListDecorations(value: string): string {
  return value
    .replace(/\*\*/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ' ')
    .replace(/[\u2600-\u27BF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isNameChar(ch: string): boolean {
  return /[0-9A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüűÄÖÜäöüßȘȚĂÂÎșțăâî-]/.test(ch)
}

function listedProductHead(value: string): string {
  const cleaned = stripListDecorations(value)
  const withoutPrice = cleaned.replace(/\s+\d[\d\s.,]*\s*(Ft|HUF|€|EUR)\b.*$/i, '')
  return withoutPrice.split(/\s+[–—-]\s+/)[0]?.trim() ?? withoutPrice.trim()
}

function findNameSpans(text: string, name: string): Array<{ start: number; end: number }> {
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

function allowedNameList(products: Array<{ name: string }>): string[] {
  return [...new Set(products.map((p) => p.name.trim()).filter(Boolean))]
}

function candidateContainsExactAllowedName(candidate: string, allowedNames: string[]): boolean {
  return allowedNames.some((name) => findNameSpans(candidate, name).length > 0)
}

/** Számozott / felsorolásos tételek és idézett terméknevek a válaszból. */
export function extractChatReplyProductCandidates(text: string): string[] {
  const candidates: string[] = []
  for (const line of text.split('\n')) {
    const listed = line.match(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/)
    if (listed?.[1]) {
      const head = listedProductHead(listed[1])
      if (head) candidates.push(head)
    }
  }

  const quoteRe = /[„"«]([^”"»]{4,80})[”"»]/g
  let quote: RegExpExecArray | null
  while ((quote = quoteRe.exec(text)) !== null) {
    const head = listedProductHead(quote[1] ?? '')
    if (head) candidates.push(head)
  }

  return candidates
}

export function chatReplyNamesDisallowedProduct(
  text: string,
  allowedProducts: Array<{ name: string }>,
  catalogNames: string[] = []
): boolean {
  const allowedNames = allowedNameList(allowedProducts)
  const allowedSpans = allowedNames.flatMap((name) => findNameSpans(text, name))

  const otherCatalogNames = [...new Set(catalogNames.map((n) => n.trim()).filter(Boolean))]
    .filter((name) => !allowedNames.some((allowed) => allowed.toLowerCase() === name.toLowerCase()))
    .sort((a, b) => b.length - a.length)

  for (const name of otherCatalogNames) {
    const spans = findNameSpans(text, name)
    if (spans.some((span) => !spanCoveredByAllowed(span, allowedSpans))) {
      return true
    }
  }

  if (allowedNames.length === 0) return false

  for (const candidate of extractChatReplyProductCandidates(text)) {
    if (!candidateContainsExactAllowedName(candidate, allowedNames)) {
      return true
    }
  }

  return false
}

export function formatChatRecommendedProductNames(
  products: Array<{ name: string }>
): string {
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

/**
 * Ha a modell más terméket nevez meg, mint amit a keresés visszaadott,
 * a kártyák pontos neveiből épített rövid válasz lép a helyére.
 */
export function enforceChatReplyProductNames(input: {
  text: string
  allowedProducts: ChatRecommendedProduct[]
  catalogNames?: string[]
  locale: Locale
  missingExactMatch?: boolean
}): string {
  const allowed = input.allowedProducts.slice(0, 3)
  if (allowed.length === 0) return input.text
  if (!chatReplyNamesDisallowedProduct(input.text, allowed, input.catalogNames ?? [])) {
    return input.text
  }
  return buildChatReplyFromRecommendedProductNames(
    allowed,
    input.locale,
    !!input.missingExactMatch
  )
}
