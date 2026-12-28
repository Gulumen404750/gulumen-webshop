/**
 * AI chat termékalapú keresés / ajánlás – Prisma (DB-first), mock fallback.
 * A találatokat a chat UI interaktív termékkártyaként jeleníti meg.
 */

import { prisma, isDbConfigured } from '@/lib/prisma'
import { getAllProductsAsync, type Product } from '@/lib/data'
import { resolveChatProductPricing } from '@/lib/chat-product-context'
import type { Locale } from '@/i18n/locales'
import { DEFAULT_LOCALE } from '@/i18n/locales'
import {
  extractChatOrderId,
  isOrderCancellationIntent,
  shouldSuppressProductCards,
} from '@/lib/chat-conversation-mode'
import {
  isEmpathicGiftAsk,
  mentionsReturnOrRefund,
  mentionsShipping,
} from '@/lib/chat-message-intent'
import {
  formatCustomerPrice,
  usesEuroCopy,
  type CustomerMoneyDisplay,
} from '@/lib/display-money'

export const CHAT_PRODUCT_RECOMMENDATION_LIMIT = 3

export type ChatRecommendedProduct = {
  id: string
  slug: string
  name: string
  priceHuf: number
  discountPriceHuf: number | null
  onSale: boolean
  saleStartAt: Date | string | null
  saleEndAt: Date | string | null
  image: string
  category: string
}

/** Ékezet nélkül is szűr: a „kozott” ne legyen „koz” kulcsszó, ami az eszközökre illik. */
const STOP_WORDS = new Set(
  [
    // HU
    'a',
    'az',
    'egy',
    'és',
    'vagy',
    'van',
    'volt',
    'lesz',
    'hogy',
    'ez',
    'azt',
    'csak',
    'már',
    'még',
    'nem',
    'igen',
    'mi',
    'mit',
    'milyen',
    'hol',
    'hova',
    'mennyi',
    'hány',
    'kell',
    'kéne',
    'kene',
    'kellene',
    'lenne',
    'szeretnék',
    'szeretnek',
    'szeretném',
    'szeretne',
    'keresek',
    'keresünk',
    'keresnék',
    'nézek',
    'néznék',
    'mutass',
    'mutasd',
    'mutatnal',
    'mutatnál',
    'ajanl',
    'ajánl',
    'ajanlj',
    'ajánlj',
    'ajanlok',
    'ajánlok',
    'ajanlanek',
    'ajánlanék',
    'javasol',
    'javasolj',
    'javasolnek',
    'javasolnék',
    'kérlek',
    'kérek',
    'valami',
    'valamit',
    'nekem',
    'nekünk',
    'lenne',
    'tudsz',
    'tudna',
    'adni',
    'adjak',
    'adjam',
    'adjunk',
    'adna',
    'adnal',
    'adnál',
    'anya',
    'anyanak',
    'anyának',
    'anyam',
    'anyám',
    'anyamnak',
    'anyámnak',
    'anyu',
    'anyunak',
    'apa',
    'apanak',
    'apának',
    'mother',
    'mom',
    'mum',
    'dad',
    'father',
    'order',
    'lehet',
    'kartya',
    'kártya',
    'kartyaval',
    'kártyával',
    'kartyas',
    'kártyás',
    'fizetni',
    'fizetes',
    'fizetés',
    'fizethetek',
    'payment',
    'segítesz',
    'elegem',
    'találok',
    'semmit',
    'semmi',
    'között',
    'segítség',
    'csinálj',
    'adj',
    'adnál',
    'aszon',
    'asszony',
    'asszonynak',
    'feleseg',
    'feleség',
    'felesegem',
    'feleségem',
    'felesegemnek',
    'feleségemnek',
    'helyette',
    'helyett',
    'mellette',
    'felette',
    'helyezte',
    'van-e',
    'vané',
    'lenne-e',
    'kapható',
    'elérhető',
    'webshop',
    'bolt',
    'gulumen',
    'termekeket',
    'termékeket',
    'termekek',
    'termékek',
    'termek',
    'termék',
    // EN
    'the',
    'an',
    'and',
    'or',
    'is',
    'are',
    'was',
    'were',
    'be',
    'to',
    'for',
    'of',
    'in',
    'on',
    'at',
    'do',
    'you',
    'me',
    'my',
    'i',
    'we',
    'have',
    'has',
    'want',
    'need',
    'looking',
    'show',
    'please',
    'some',
    'something',
    'anything',
    'any',
    'can',
    'could',
    'would',
    'like',
    'get',
    'buy',
    'finding',
    'find',
    'about',
    'with',
    'from',
    'recommend',
    'recommendation',
    'instead',
    'wife',
    'gift',
    'give',
    'what',
    'birthday',
    'product',
    'products',
    // DE
    'der',
    'die',
    'das',
    'ein',
    'eine',
    'und',
    'oder',
    'ich',
    'wir',
    'du',
    'mir',
    'bitte',
    'suche',
    'suchen',
    'möchte',
    'moechte',
    'haben',
    'gibt',
    'etwas',
    'welche',
    'welches',
    'empfehl',
    'empfehle',
    'empfehlen',
    'stattdessen',
    'geschenk',
    'geburtstag',
    'brauche',
    'meiner',
    'frau',
    'kannst',
    'geben',
    'produkt',
    'produkte',
    // RO
    'un',
    'o',
    'și',
    'si',
    'sau',
    'eu',
    'noi',
    'vreau',
    'caut',
    'te',
    'rog',
    'aveți',
    'aveti',
    'pentru',
    'recomand',
    'recomanzi',
    'cadou',
    'nevoie',
    'nastere',
    'sotiei',
    'sotie',
    'ziua',
    'poti',
    'produs',
    'produse',
  ].flatMap((w) => [w.toLowerCase(), stripDiacritics(w.toLowerCase())])
)

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * Magyar (és hasonló) ragok levágása, hogy „lámpákat” → „lampa” egyezzen a katalógussal.
 * Leghosszabb illeszkedő végződés először; a tő legalább 3 karakter maradjon.
 */
export function stemSearchToken(token: string): string[] {
  const raw = token.toLowerCase().trim()
  if (raw.length < 3) return raw ? [raw] : []

  const ascii = stripDiacritics(raw)
  const out = new Set<string>([raw, ascii])

  const suffixes = [
    'knak',
    'knek',
    'kat',
    'ket',
    'kot',
    'köt',
    'kat',
    'val',
    'vel',
    'nak',
    'nek',
    'ban',
    'ben',
    'hoz',
    'hez',
    'höz',
    'tol',
    'től',
    'rol',
    'ről',
    'ra',
    're',
    'ba',
    'be',
    'ul',
    'ül',
    'ig',
    'ok',
    'ak',
    'ek',
    'ök',
    'uk',
    'ük',
    'at',
    'et',
    'ot',
    'öt',
    'ut',
    'üt',
    't',
  ]

  for (const base of [ascii, raw]) {
    for (const suffix of suffixes) {
      if (base.endsWith(suffix) && base.length - suffix.length >= 3) {
        const stem = base.slice(0, -suffix.length)
        out.add(stem)
        out.add(stripDiacritics(stem))
      }
    }
  }

  return [...out].filter((t) => t.length >= 3)
}

/** Panasz, szállítás, pont, biztonság: mindig tilt, vásárlási szándék mellett is. */
const ALWAYS_NON_PRODUCT_PATTERNS =
  /\b(szállítás|feladás|mikor érkezik|mikor jön|csomag\w*|küldemény\w*|kuldemeny\w*|tracking|shipping|delivery|versand|lieferung|visszaküld|visszatérít|refund|return|rückgabe|panasz|reklamáció|complaint|beschwerde|törött|torott|hibás\w*|hibas\w*|sérült|serult|damaged|broken|defective|ajándékpont\w*|ajandekpont\w*|gift points?|hűségpont\w*|husegpont\w*|kártyaszám|cvv|jelszó|password|ügyvéd|lawyer|chargeback|hányadika|hány óra|what time|what date)\b/i

const GIFT_COMPATIBLE_WORDS =
  /\b(szállítás|shipping|delivery|versand|lieferung|törött|torott|sérült|serult|damaged|broken|defective)\b/gi

/** Saját rendelés / ügyintézés: mindig tilt, vásárlási szándék mellett is. */
const OWN_ORDER_SERVICE_PATTERNS =
  /\b(rendelésem\w*|rendelesem\w*|my(?:\s+[a-z0-9'-]+){0,3}\s+orders?|i(?:'ve|\s+have)?\s+ordered|lemond\w*|le\s+szeretn\w*\s+mondani|módosít\w*|modosit\w*|számla\w*|szamla\w*|cancel\w*|invoice\w*)\b/i

/** Rendelés / fizetés: csak vásárlási vagy ajándékszándék nélkül tilt. */
const ORDER_OR_PAYMENT_PATTERNS =
  /\b(fizetés|fizetni|fizethetek|payment|zahlung|utánvét|utanvet|kártyával|kartyaval|kártyás|kartyas|rendelés\w*|rendeles\w*|order|bestellung|comanda)\b/i

/** Vásárlási vagy ajándékszándék: a rendelés/fizetés tiltást felülírja. A puszta alkalom (karácsony) ide nem tartozik. */
const PURCHASE_OR_GIFT_INTENT_PATTERNS =
  /\b(keresek|keresünk|keresnék|kellene|kéne|kene|mit vegyek|mit adjak|mit vegyünk|what to buy|what should i (?:buy|get)|order (?:a|an|some)|looking for|ajánlj|ajánlok|ajánlasz|recommend|ajándék(?!pont)\w*|ajandek(?!pont)\w*|gift(?!\s*points?)|geschenk|cadou|lámpa|lámpát|lámpák|lámpákat|lamp|lampe|táska|táskát|bag)\b/i

const PRODUCT_INTENT_PATTERNS =
  /\b(ajánlj|ajánlok|ajánlasz|ajánl(?!ott)|javasol|recommend|empfehl|mit vegyek|mit adjak|what to buy|i would like|keresek|keresünk|szeretnék|szeretnek|szeretném|kellene|kéne|kene|nézek|looking for|suche|caut|lámpa|lámpát|lámpák|lámpákat|taska|táska|táskát|bag|lampe|lamp|produk|termék|product|ajándék(?!pont)\w*|ajandek(?!pont)\w*|gift(?!\s*points?)|geschenk|cadou|születésnap|szuletesnap|szülinap|szulinap|névnap|nevnap|karácsony|karacsony|birthday|christmas|geburtstag|weihnacht|otthon|home|konyha|kitchen|küche|nappali|íróasztal|gyerek|dekor|deco|állvány|tartó|szervező|organiz|virág|növény|macska|kutya|óra|óraállvány|telefon|töltő|cable|kábel)\b/i

export function isProductSearchQuery(message: string): boolean {
  const msg = message.trim()
  if (msg.length < 2) return false
  if (isNonProductChatQuestion(msg)) return false
  if (
    /\b(köszönöm|thanks|thank you|danke|tschüss|bye|viszontlátásra|szia|hello|helló)\b/i.test(
      msg
    ) &&
    !PRODUCT_INTENT_PATTERNS.test(msg)
  ) {
    return false
  }
  if (PRODUCT_INTENT_PATTERNS.test(msg)) return true
  if (isGiftOrRecommendationQuery(msg)) return true
  // Van legalább egy értelmes kulcsszó (nem stop word) – pl. „asztali óra”
  return extractSearchKeywords(msg).length > 0
}

function isStopWord(token: string): boolean {
  const lower = token.toLowerCase()
  if (STOP_WORDS.has(lower)) return true
  return STOP_WORDS.has(stripDiacritics(lower))
}

/** Kulcsszavak kinyerése a felhasználói üzenetből (ragozott alakok töveivel együtt). */
export function extractSearchKeywords(message: string): string[] {
  const normalized = stripDiacritics(message.toLowerCase()).replace(/[^a-z0-9\s-]/gi, ' ')

  const tokens = normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !isStopWord(t))

  // Eredeti (ékezetes) tokenek is – DB-ben gyakran ékezetes név van
  const originalTokens = message
    .toLowerCase()
    .replace(/[^a-záéíóöőúüűäößșțăâî0-9\s-]/gi, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !isStopWord(t))

  const expanded: string[] = []
  for (const token of [...originalTokens, ...tokens]) {
    for (const stem of stemSearchToken(token)) {
      if (!isStopWord(stem)) expanded.push(stem)
    }
  }

  const merged = [...new Set(expanded)]
  // Prefer shorter stems first for DB contains matching (lampa before lampakat)
  merged.sort((a, b) => a.length - b.length || a.localeCompare(b))
  return merged.slice(0, 12)
}

function scoreHaystack(haystack: string, keywords: string[]): number {
  if (!haystack.trim() || keywords.length === 0) return 0
  const hay = haystack.toLowerCase()
  const asciiHay = stripDiacritics(hay)
  let score = 0
  for (const kw of keywords) {
    const variants = stemSearchToken(kw)
    let best = 0
    for (const variant of variants) {
      const asciiKw = stripDiacritics(variant)
      if (hay.includes(variant) || asciiHay.includes(asciiKw)) {
        best = Math.max(best, variant.length >= 5 ? 3 : 2)
        continue
      }
      // Részleges: „lamp” ↔ „lampa”, „asztal” ↔ „asztali”.
      // Szigorú hossz: „lamp” ne illeszkedjen „laptop” táskára.
      if (asciiKw.length >= 4) {
        const hayWords = asciiHay.split(/[^a-z0-9]+/).filter(Boolean)
        for (const word of hayWords) {
          if (word.startsWith(asciiKw) || asciiKw.startsWith(word)) {
            const longer = Math.max(word.length, asciiKw.length)
            const shorter = Math.min(word.length, asciiKw.length)
            if (longer - shorter <= 1) {
              best = Math.max(best, 2)
            }
          }
        }
      }
    }
    score += best
  }
  return score
}

export function scoreProductFields(
  product: Pick<ChatRecommendedProduct, 'name' | 'slug' | 'category'> & {
    description?: string | null
    nameEn?: string | null
    nameDe?: string | null
    nameRo?: string | null
  },
  keywords: string[]
): { nameScore: number; descScore: number; total: number } {
  const nameHay = [
    product.name,
    product.nameEn,
    product.nameDe,
    product.nameRo,
    product.slug,
    product.category,
  ]
    .filter(Boolean)
    .join(' ')
  const nameScore = scoreHaystack(nameHay, keywords)
  const descScore = scoreHaystack(product.description ?? '', keywords)
  return { nameScore, descScore, total: nameScore * 3 + descScore }
}

export function scoreProductAgainstKeywords(
  product: Pick<ChatRecommendedProduct, 'name' | 'slug' | 'category'> & {
    description?: string | null
    nameEn?: string | null
    nameDe?: string | null
    nameRo?: string | null
  },
  keywords: string[]
): number {
  const { nameScore, descScore } = scoreProductFields(product, keywords)
  return nameScore + descScore
}

function pickNamedKeywordHits<T extends { nameScore: number; total: number }>(
  scored: T[],
  limit: number
): T[] {
  const named = scored.filter((x) => x.nameScore > 0).sort((a, b) => b.total - a.total)
  if (named.length === 0) return []
  const top = named[0].total
  const minKeep = Math.max(2, Math.floor(top * 0.5))
  return named.filter((x) => x.total >= minKeep).slice(0, limit)
}

function localizedCatalogName(
  row: {
    name: string
    nameEn?: string | null
    nameDe?: string | null
    nameRo?: string | null
    slug?: string
    id?: string
  },
  locale: Locale
): string {
  const fallback = row.name?.trim() || row.slug || row.id || ''
  if (locale === 'en') return (row.nameEn || row.name || fallback).trim()
  if (locale === 'de') return (row.nameDe || row.nameEn || row.name || fallback).trim()
  if (locale === 'ro') return (row.nameRo || row.nameEn || row.name || fallback).trim()
  return (row.name || fallback).trim()
}

const productSelect = {
  id: true,
  slug: true,
  name: true,
  nameEn: true,
  nameDe: true,
  nameRo: true,
  priceHuf: true,
  discountPriceHuf: true,
  onSale: true,
  saleStartAt: true,
  saleEndAt: true,
  image: true,
  category: true,
} as const

function mapDbRowToRecommended(
  row: {
    id: string
    slug: string
    name: string
    nameEn?: string | null
    nameDe?: string | null
    nameRo?: string | null
    priceHuf: number
    discountPriceHuf: number | null
    onSale: boolean
    saleStartAt: Date | null
    saleEndAt: Date | null
    image: string
    category: string
  },
  locale: Locale
): ChatRecommendedProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: localizedCatalogName(row, locale),
    priceHuf: row.priceHuf,
    discountPriceHuf: row.discountPriceHuf,
    onSale: row.onSale,
    saleStartAt: row.saleStartAt,
    saleEndAt: row.saleEndAt,
    image: row.image,
    category: row.category,
  }
}

function mapProductToRecommended(p: Product, locale: Locale): ChatRecommendedProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: localizedCatalogName(p, locale),
    priceHuf: p.priceHuf,
    discountPriceHuf: p.discountPriceHuf ?? null,
    onSale: !!p.onSale,
    saleStartAt: p.saleStartAt ?? null,
    saleEndAt: p.saleEndAt ?? null,
    image: p.image,
    category: p.category,
  }
}

async function searchProductsInDb(
  keywords: string[],
  limit: number,
  excludeProductIds: string[] = [],
  locale: Locale = DEFAULT_LOCALE
): Promise<ChatRecommendedProduct[]> {
  if (!isDbConfigured()) return []
  const blocked = excludeProductIds.filter(Boolean)
  const notIn = blocked.length > 0 ? { id: { notIn: blocked } } : {}

  if (keywords.length === 0) {
    const rows = await prisma.product.findMany({
      where: { active: true, archived: false, ...notIn },
      orderBy: [{ likesCount: 'desc' }, { updatedAt: 'desc' }],
      take: limit + blocked.length,
      select: productSelect,
    })
    return rows.map((row) => mapDbRowToRecommended(row, locale)).slice(0, limit)
  }

  const dbKeywords = [...new Set(keywords.flatMap((kw) => stemSearchToken(kw)))].slice(0, 24)

  const orFilters = dbKeywords.flatMap((kw) => [
    { name: { contains: kw, mode: 'insensitive' as const } },
    { nameEn: { contains: kw, mode: 'insensitive' as const } },
    { nameDe: { contains: kw, mode: 'insensitive' as const } },
    { nameRo: { contains: kw, mode: 'insensitive' as const } },
    { slug: { contains: kw, mode: 'insensitive' as const } },
    { category: { contains: kw, mode: 'insensitive' as const } },
    { description_hu: { contains: kw, mode: 'insensitive' as const } },
    { description_en: { contains: kw, mode: 'insensitive' as const } },
  ])

  const rows = await prisma.product.findMany({
    where: {
      active: true,
      archived: false,
      ...notIn,
      OR: orFilters,
    },
    orderBy: [{ likesCount: 'desc' }, { updatedAt: 'desc' }],
    take: Math.max(limit * 4, 12),
    select: {
      ...productSelect,
      description_hu: true,
    },
  })

  const toScored = (
    row: (typeof rows)[number]
  ): { product: ChatRecommendedProduct; nameScore: number; total: number } => {
    const fields = scoreProductFields(
      { ...row, description: row.description_hu },
      keywords
    )
    return {
      product: mapDbRowToRecommended(row, locale),
      nameScore: fields.nameScore,
      total: fields.total,
    }
  }

  let scored = rows.map(toScored)
  let picked = pickNamedKeywordHits(scored, limit)

  // Ékezet / ragozás miatt a SQL contains gyakran 0 sort ad (lámpa vs lampa).
  // Ilyenkor népszerű poolon JS-ben pontozunk ascii-tűrően, de CSAK név/slug/kategória egyezés.
  if (picked.length === 0) {
    const pool = await prisma.product.findMany({
      where: { active: true, archived: false, ...notIn },
      orderBy: [{ likesCount: 'desc' }, { updatedAt: 'desc' }],
      take: 120,
      select: {
        ...productSelect,
        description_hu: true,
      },
    })
    scored = pool.map(toScored)
    picked = pickNamedKeywordHits(scored, limit)
  }

  return picked.map((x) => x.product)
}

async function searchProductsInMemory(
  keywords: string[],
  limit: number,
  excludeProductIds: string[] = [],
  locale: Locale = DEFAULT_LOCALE
): Promise<ChatRecommendedProduct[]> {
  const all = await getAllProductsAsync()
  const blocked = new Set(excludeProductIds)
  const active = all.filter(
    (p) => p.active !== false && p.archived !== true && !blocked.has(p.id)
  )

  if (keywords.length === 0) {
    return active
      .slice()
      .sort((a, b) => (b.likesCount ?? 0) - (a.likesCount ?? 0))
      .slice(0, limit)
      .map((p) => mapProductToRecommended(p, locale))
  }

  const scored = active.map((p) => {
    const fields = scoreProductFields(
      {
        name: p.name,
        nameEn: p.nameEn,
        nameDe: p.nameDe,
        nameRo: p.nameRo,
        slug: p.slug,
        category: p.category,
        description: p.description_hu ?? p.description,
      },
      keywords
    )
    return {
      product: mapProductToRecommended(p, locale),
      nameScore: fields.nameScore,
      total: fields.total,
    }
  })

  return pickNamedKeywordHits(scored, limit).map((x) => x.product)
}

export type ChatProductMatchKind = 'keyword' | 'catalog_browse' | 'alternatives' | 'none'

export type ChatProductSearchResult = {
  products: ChatRecommendedProduct[]
  matchKind: ChatProductMatchKind
  /** Konkrét termékkeresés, de nincs kulcsszavas találat a katalógusban. */
  missingExactMatch: boolean
}

const GENERIC_INTENT_TOKEN =
  /^(ajanl|javasol|recommend|empfehl|gift|ajandek|geschenk|cadou|home|otthon|unnep|szuletesnap|szulinap|nevnap|karacsony|christmas|birthday|geburtstag|weihnacht|craciun|vegyek|vegyel|venni|vennem|buy|kaufen|cumpar|helyette|helyett|instead|stattdessen|adni|adjak|adjam|kene|kellene|szeretnek|feleseg|wife|anya|anyanak|anyam|anyamnak|mother|mom|order|lehet|kartya|kartyaval|fizetni|payment)$/i

const GENERIC_INTENT_STEMS = [
  'ajandek',
  'geschenk',
  'cadou',
  'recommend',
  'empfehl',
  'szuletesnap',
  'szulinap',
  'nevnap',
  'karacsony',
  'christmas',
  'birthday',
  'geburtstag',
  'weihnacht',
  'craciun',
  'vegyek',
  'venni',
  'helyett',
  'instead',
  'feleseg',
  'asszony',
  'szeretn',
  'kellene',
  'anyanak',
  'anyamnak',
  'kartya',
  'fizet',
] as const

function isGenericIntentKeyword(token: string): boolean {
  const ascii = stripDiacritics(token.toLowerCase())
  if (GENERIC_INTENT_TOKEN.test(ascii)) return true
  if (isFollowUpTypoToken(ascii)) return true
  return GENERIC_INTENT_STEMS.some(
    (stem) =>
      ascii.length >= 4 &&
      stem.length >= 4 &&
      (ascii.startsWith(stem) || stem.startsWith(ascii))
  )
}

function asciiMessage(message: string): string {
  return stripDiacritics(message.toLowerCase())
}

function hasPurchaseOrGiftIntent(message: string): boolean {
  if (PURCHASE_OR_GIFT_INTENT_PATTERNS.test(message)) return true
  const ascii = asciiMessage(message)
  return /\b(keresek|keresunk|keresnek|kellene|kene|mit vegyek|mit adjak|mit vegyunk|what to buy|order (?:a|an|some)|looking for|ajanl|recommend|ajandek(?!pont)|gift(?!\s*points?)|geschenk|cadou|lampa|lamp|lampe|taska|bag)\b/.test(
    ascii
  )
}

function hasGiftOrRecommendationIntent(message: string): boolean {
  const ascii = asciiMessage(message)
  if (/(ajandekpont|gift points?|husegpont|ajanlott kuldemeny)/.test(ascii)) return false
  if (isEmpathicGiftAsk(message)) return true
  const purchaseOrGiftIntent =
    hasPurchaseOrGiftIntent(message) ||
    /(keres|kellene|\bkene\b|mit vegyek|mit adjak|looking for|order (?:a|an|some))/.test(ascii)
  return (
    /(ajandek(?!pont)|gift(?!\s*points?)|geschenk|cadou|szuletesnap|szulinap|birthday|geburtstag|nevnap|nameday|ajanl(?!ott)|recommend|empfehl|javasol)/.test(
      ascii
    ) ||
    (/(karacsony|christmas|weihnacht|craciun)/.test(ascii) && purchaseOrGiftIntent) ||
    /\b(mit vegyek|mit adjak|mit tudsz adni|mit ajanlasz|mit javasolsz|what can you (give|offer|recommend)|what do you recommend|was kannst du|was empfiehlst|ce (imi )?poti (da|recomanda)|ce recomanzi)\b/.test(
      ascii
    ) ||
    (/\b(kellene|kene)\b/.test(ascii) && /\b(valami|valamit|ajandek|gift)\b/.test(ascii))
  )
}

export function isOwnOrderServiceQuestion(message: string): boolean {
  if (OWN_ORDER_SERVICE_PATTERNS.test(message)) return true
  return OWN_ORDER_SERVICE_PATTERNS.test(asciiMessage(message))
}

const OWN_ORDER_STATUS_PATTERNS =
  /\b(arrive|arrival|where is it|where is my|where'?s (?:my|it)|when will|where does|order status|status of (?:my |the )?order|has it arrived|did you ship|mikor (?:erkezik|jön|jon)|hol van|hol tart(?:otok)?|hol jar\w*|megjott mar|mi van a rendeles\w*|tracking|shipment status|feladt\w*)\b/i

const IMPLICIT_OWN_ORDER_STATUS_PATTERNS =
  /\b(hol tart(?:otok)?|hol jar\w*|megjott mar|feladtatok mar|feladt\w* mar|mi van a rendeles\w*)\b/i

const POSSESSIVE_OWN_ITEM_PATTERNS =
  /\b(lámpám\w*|lampam\w*|csomagom\w*|küldeményem\w*|kuldemenyem\w*|termékem\w*|termekem\w*|my lamp|my package|my item|my parcel)\b/i

function hasOwnItemReference(message: string): boolean {
  if (isOwnOrderServiceQuestion(message)) return true
  return (
    POSSESSIVE_OWN_ITEM_PATTERNS.test(message) ||
    POSSESSIVE_OWN_ITEM_PATTERNS.test(asciiMessage(message))
  )
}

/** Saját rendelés állapota / érkezése: a chat nem nézi meg a rendelést. */
export function isOwnOrderStatusQuestion(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  if (isOrderCancellationIntent(msg)) return false
  if (/\b(invoice\w*|számla\w*|szamla\w*)\b/i.test(msg)) return false
  const ascii = asciiMessage(msg)
  const statusAsk =
    OWN_ORDER_STATUS_PATTERNS.test(msg) || OWN_ORDER_STATUS_PATTERNS.test(ascii)
  if (!statusAsk) return false
  if (hasOwnItemReference(msg)) return true
  if (IMPLICIT_OWN_ORDER_STATUS_PATTERNS.test(msg) || IMPLICIT_OWN_ORDER_STATUS_PATTERNS.test(ascii)) {
    return true
  }
  return !!extractChatOrderId(msg)
}

/** Ajándék / általános ajánlás: alkalom, „mit tudsz adni” – ékezet nélkül is. */
export function isGiftOrRecommendationQuery(message: string): boolean {
  if (isNonProductChatQuestion(message)) return false
  return hasGiftOrRecommendationIntent(message)
}

const FOLLOW_UP_TYPO_EXCLUDE = new Set(['mellette', 'felette', 'helyezte', 'helyezett', 'helyette'])

function isFollowUpTypoToken(token: string): boolean {
  const ascii = stripDiacritics(token.toLowerCase())
  if (!ascii) return false
  if (FOLLOW_UP_TYPO_EXCLUDE.has(ascii)) return false
  if (!(ascii.startsWith('hel') || ascii.startsWith('ehl'))) return false
  if (ascii === 'ehljettte' || ascii === 'helyete' || ascii === 'heljette') return true
  if (ascii.length >= 6 && ascii.length <= 12) {
    return editDistance(ascii, 'helyette') <= 2
  }
  return false
}

function editDistance(a: string, b: string): number {
  const rows = a.length + 1
  const cols = b.length + 1
  const dp = Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
  for (let i = 0; i < rows; i++) dp[i][0] = i
  for (let j = 0; j < cols; j++) dp[0][j] = j
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[a.length][b.length]
}

/** Önmagában nem termékkeresés: helyette / mit tudsz adni / elírás. */
export function isFollowUpRecommendationQuery(message: string): boolean {
  const ascii = asciiMessage(message)
  if (
    /\b(helyette|helyett|instead|stattdessen|something else|what else|was anderes|altceva|in loc)\b/.test(
      ascii
    )
  ) {
    return true
  }
  if (/\b(mit tudsz adni|mit ajanlasz|what can you (give|offer)|what else)\b/.test(ascii)) {
    return true
  }
  return ascii
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .some((token) => isFollowUpTypoToken(token))
}

export function isNonProductChatQuestion(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  if (mentionsReturnOrRefund(msg)) return true
  const giftIntent = hasGiftOrRecommendationIntent(msg)
  // Ajándékkérésnél a szállítás és a puszta „törött” szó nem tilt; a valódi panaszt lent szűrjük.
  const checked = giftIntent ? msg.replace(GIFT_COMPATIBLE_WORDS, ' ') : msg
  if (ALWAYS_NON_PRODUCT_PATTERNS.test(checked)) return true
  if (mentionsShipping(msg) && !giftIntent) return true
  if (isOwnOrderServiceQuestion(msg)) return true
  if (ORDER_OR_PAYMENT_PATTERNS.test(msg) && !hasPurchaseOrGiftIntent(msg)) return true
  if (shouldSuppressProductCards(msg)) return true
  return false
}

function priorLooksLikeGiftOrProduct(priorUserMessages: string[]): boolean {
  return priorUserMessages.some((prior) => {
    if (isNonProductChatQuestion(prior)) return false
    return isGiftOrRecommendationQuery(prior) || isProductSearchQuery(prior)
  })
}

/** Önmagában csak „helyette / instead”: ajánlás csak előző ajándék- vagy terméküzenet után. */
export function isBareInsteadFollowUp(message: string): boolean {
  if (isNonProductChatQuestion(message)) return false
  if (isGiftOrRecommendationQuery(message)) return false
  return isFollowUpRecommendationQuery(message)
}

function specificCatalogKeywords(message: string): string[] {
  return extractSearchKeywords(message).filter((k) => !isGenericIntentKeyword(k) && !isStopWord(k))
}

/** Az új üzenet önmagában nem érthető: előző 1–2 vásárlói mondat kell. */
export function shouldConsultPriorChatMessages(
  message: string,
  priorUserMessages: string[] = []
): boolean {
  if (priorUserMessages.filter((m) => m.trim()).length === 0) return false
  if (isNonProductChatQuestion(message)) return false
  if (isBareInsteadFollowUp(message) || isFollowUpRecommendationQuery(message)) {
    return priorLooksLikeGiftOrProduct(priorUserMessages)
  }
  const specific = specificCatalogKeywords(message)
  if (specific.length === 0 && isGiftOrRecommendationQuery(message)) return false
  if (specific.length === 0 && !isGiftOrRecommendationQuery(message)) {
    return priorLooksLikeGiftOrProduct(priorUserMessages)
  }
  return false
}

export function buildChatSearchMessage(
  message: string,
  priorUserMessages: string[] = []
): string {
  const prior = priorUserMessages.map((m) => m.trim()).filter(Boolean).slice(-2)
  if (!shouldConsultPriorChatMessages(message, prior)) return message
  return [...prior, message].join(' ')
}

function emptySearchResult(): ChatProductSearchResult {
  return { products: [], matchKind: 'none', missingExactMatch: false }
}

/** Konkrét terméknév/kategória vs. általános „ajánlj valamit / ajándék”. */
export function resolveChatProductSearchIntent(message: string): {
  isProductSearch: boolean
  specificKeywords: string[]
  recommendOnly: boolean
} {
  const isProductSearch = isProductSearchQuery(message)
  if (!isProductSearch) {
    return { isProductSearch: false, specificKeywords: [], recommendOnly: false }
  }
  const keywords = extractSearchKeywords(message)
  const giftOrRecommend = isGiftOrRecommendationQuery(message)
  const specificKeywords = keywords.filter((k) => {
    if (isGenericIntentKeyword(k) || isStopWord(k)) return false
    if (giftOrRecommend && isGiftShippingLeftoverKeyword(k, message)) return false
    return true
  })
  return {
    isProductSearch: true,
    specificKeywords,
    recommendOnly: specificKeywords.length === 0,
  }
}

function isGiftShippingLeftoverKeyword(token: string, message: string): boolean {
  const ascii = stripDiacritics(token.toLowerCase())
  if (
    /^((?:ki|haz|hazhoz)?szallitas\w*|futar\w*|shipping|delivery|versand|lieferung|livrare|mennyibe|kerul)$/.test(ascii)
  ) {
    return true
  }
  return ascii === 'ker' && /\bkerul\b/.test(asciiMessage(message))
}

function resultFromHits(
  hits: ChatRecommendedProduct[],
  recommendOnly: boolean
): ChatProductSearchResult {
  if (recommendOnly) {
    return {
      products: hits,
      matchKind: hits.length > 0 ? 'catalog_browse' : 'none',
      missingExactMatch: false,
    }
  }
  if (hits.length > 0) {
    return { products: hits, matchKind: 'keyword', missingExactMatch: false }
  }
  return { products: [], matchKind: 'none', missingExactMatch: true }
}

async function loadChatSearchHits(
  keywords: string[],
  take: number,
  excludeProductIds: string[],
  locale: Locale
): Promise<ChatRecommendedProduct[]> {
  try {
    if (isDbConfigured()) {
      return await searchProductsInDb(keywords, take, excludeProductIds, locale)
    }
  } catch {
    // fallback memóriára
  }
  return searchProductsInMemory(keywords, take, excludeProductIds, locale)
}

/**
 * Releváns termékek keresése a chat üzenet alapján (max 2–3).
 * Konkrét keresésnél NEM töltjük fel idegen népszerű termékekkel a listát:
 * ha nincs kulcsszavas találat, a találat hiánycikk, a népszerű darabok csak
 * külön jelölt ALTERNATÍVÁK lehetnek.
 */
export async function searchProductsForChat(
  message: string,
  options: {
    limit?: number
    excludeProductIds?: string[]
    locale?: Locale
    priorUserMessages?: string[]
    priorProductIds?: string[]
  } = {}
): Promise<ChatProductSearchResult> {
  const take = Math.min(
    Math.max(options.limit ?? CHAT_PRODUCT_RECOMMENDATION_LIMIT, 1),
    CHAT_PRODUCT_RECOMMENDATION_LIMIT
  )
  const priorUserMessages = (options.priorUserMessages ?? []).map((m) => m.trim()).filter(Boolean).slice(-2)
  const priorProductIds = uniqueProductIds(options.priorProductIds ?? []).slice(
    0,
    CHAT_PRODUCT_RECOMMENDATION_LIMIT
  )
  const excludeProductIds = uniqueProductIds([
    ...(options.excludeProductIds ?? []),
    ...(shouldExcludePriorChatRecommendations(message, priorUserMessages, priorProductIds)
      ? priorProductIds
      : []),
  ])
  const locale = options.locale ?? DEFAULT_LOCALE

  if (isNonProductChatQuestion(message)) return emptySearchResult()
  if (shouldSuppressProductCards(message, priorUserMessages)) return emptySearchResult()

  if (isBareInsteadFollowUp(message) && !priorLooksLikeGiftOrProduct(priorUserMessages)) {
    return emptySearchResult()
  }

  const searchMessage = buildChatSearchMessage(message, priorUserMessages)
  const intent = resolveChatProductSearchIntent(searchMessage)
  if (!intent.isProductSearch && !isBareInsteadFollowUp(message)) return emptySearchResult()
  if (isBareInsteadFollowUp(message) && priorLooksLikeGiftOrProduct(priorUserMessages)) {
    const browse = await loadChatSearchHits([], take, excludeProductIds, locale)
    return resultFromHits(browse, true)
  }
  if (!intent.isProductSearch) return emptySearchResult()

  const giftOrRecommend =
    isGiftOrRecommendationQuery(searchMessage) ||
    isGiftOrRecommendationQuery(message) ||
    intent.recommendOnly

  if (!intent.recommendOnly) {
    const namedHits = await loadChatSearchHits(
      intent.specificKeywords,
      take,
      excludeProductIds,
      locale
    )
    if (namedHits.length > 0) {
      return resultFromHits(namedHits, false)
    }
    // Ajándék / ajánlás: ha a maradék szó nem katalógusnév, általános ajánlás.
    if (giftOrRecommend) {
      const browse = await loadChatSearchHits([], take, excludeProductIds, locale)
      return resultFromHits(browse, true)
    }
    // Konkrét termék nincs: őszinte hiány + megjelölt alternatívák.
    const alternatives = await loadChatSearchHits([], take, excludeProductIds, locale)
    if (alternatives.length === 0) {
      return { products: [], matchKind: 'none', missingExactMatch: true }
    }
    return {
      products: alternatives,
      matchKind: 'alternatives',
      missingExactMatch: true,
    }
  }

  const browse = await loadChatSearchHits([], take, excludeProductIds, locale)
  return resultFromHits(browse, true)
}

/** Aktív katalógusnevek a válaszellenőrzéshez (más termék kiszűrése). */
export async function loadActiveChatCatalogNames(
  locale: Locale = DEFAULT_LOCALE
): Promise<string[]> {
  if (isDbConfigured()) {
    try {
      const rows = await prisma.product.findMany({
        where: { active: true, archived: false },
        select: { name: true, nameEn: true, nameDe: true, nameRo: true, slug: true, id: true },
      })
      return [...new Set(rows.map((row) => localizedCatalogName(row, locale)).filter(Boolean))]
    } catch {
      // memória / mock katalógus
    }
  }

  const all = await getAllProductsAsync()
  return [
    ...new Set(
      all
        .filter((p) => p.active !== false && p.archived !== true)
        .map((p) => localizedCatalogName(p, locale))
        .filter(Boolean)
    ),
  ]
}

/** Nyilvános katalógusban ellenőrzött, aktív termékek (chat válaszhoz). */
export async function verifyChatCatalogProducts(
  products: ChatRecommendedProduct[],
  locale: Locale = DEFAULT_LOCALE
): Promise<ChatRecommendedProduct[]> {
  if (products.length === 0) return []
  const ids = [...new Set(products.map((p) => p.id).filter(Boolean))]
  if (ids.length === 0) return []

  if (isDbConfigured()) {
    const rows = await prisma.product.findMany({
      where: { id: { in: ids }, active: true, archived: false },
      select: productSelect,
    })
    const byId = new Map(rows.map((row) => [row.id, mapDbRowToRecommended(row, locale)]))
    return ids.map((id) => byId.get(id)).filter((p): p is ChatRecommendedProduct => !!p)
  }

  const all = await getAllProductsAsync()
  const byId = new Map(
    all
      .filter((p) => p.active !== false && p.archived !== true)
      .map((p) => [p.id, mapProductToRecommended(p, locale)])
  )
  return ids.map((id) => byId.get(id)).filter((p): p is ChatRecommendedProduct => !!p)
}

export async function verifyChatCatalogProductIds(
  productIds: string[],
  locale: Locale = DEFAULT_LOCALE
): Promise<ChatRecommendedProduct[]> {
  const unique = [...new Set(productIds.filter(Boolean))].slice(0, CHAT_PRODUCT_RECOMMENDATION_LIMIT)
  if (unique.length === 0) return []
  const stubs: ChatRecommendedProduct[] = unique.map((id) => ({
    id,
    slug: '',
    name: '',
    priceHuf: 0,
    discountPriceHuf: null,
    onSale: false,
    saleStartAt: null,
    saleEndAt: null,
    image: '',
    category: '',
  }))
  return verifyChatCatalogProducts(stubs, locale)
}

/** Visszautalás korábban ajánlott (ellenőrzött) termékre. */
export function isReferringToPriorProductRecommendation(message: string): boolean {
  return /\b(ezt|azt|ezt a|azt a|az előbb|előbb|előbbit|elobb|korább|korabban|említett|említetted|ajánlottad|ajanlottad|amit mondtál|the one|that one|this one|diesen|dieses|acela|aceea)\b/i.test(
    message.trim()
  )
}

/** „Ezt kérem a kosárba”: a korábbi ajánlást tartja, nem új kosár-kulcsszavas keresést. */
export function isPriorRecommendationCartRequest(message: string): boolean {
  if (!isReferringToPriorProductRecommendation(message)) return false
  return /\b(kosárba|kosarba|kosár|kosar|cart|warenkorb|coș|cos)\b/i.test(message.trim())
}

function uniqueProductIds(ids: string[]): string[] {
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))]
}

/** „helyette / instead”: a korábban ajánlott kártyák ne jöjjenek vissza. */
export function shouldExcludePriorChatRecommendations(
  message: string,
  priorUserMessages: string[] = [],
  priorProductIds: string[] = []
): boolean {
  if (uniqueProductIds(priorProductIds).length === 0) return false
  if (isNonProductChatQuestion(message)) return false
  if (isPriorRecommendationCartRequest(message) || isReferringToPriorProductRecommendation(message)) {
    return false
  }
  if (!priorLooksLikeGiftOrProduct(priorUserMessages)) return false
  return isFollowUpRecommendationQuery(message) || isBareInsteadFollowUp(message)
}

export function attachableChatProducts(
  search: ChatProductSearchResult,
  verified: ChatRecommendedProduct[]
): ChatRecommendedProduct[] {
  if (verified.length === 0) return []
  if (search.matchKind === 'none') return []
  if (search.missingExactMatch && search.matchKind !== 'alternatives') return []
  return verified.slice(0, CHAT_PRODUCT_RECOMMENDATION_LIMIT)
}

function formatProductLines(
  products: ChatRecommendedProduct[],
  now: Date,
  display?: CustomerMoneyDisplay
): string {
  return products
    .map((p, i) => {
      const pricing = resolveChatProductPricing(
        {
          priceHuf: p.priceHuf,
          discountPriceHuf: p.discountPriceHuf,
          onSale: p.onSale,
          saleStartAt: p.saleStartAt,
          saleEndAt: p.saleEndAt,
        },
        now
      )
      const current = formatCustomerPrice(pricing.effectivePriceHuf, display)
      const priceLabel = pricing.isSale
        ? `${current} (akciós; eredeti: ${formatCustomerPrice(pricing.normalPriceHuf, display)})`
        : current
      return `${i + 1}. ${p.name} – ${priceLabel} – kategória: ${p.category} – link: /termek/${p.slug} (id: ${p.id})`
    })
    .join('\n')
}

export type RecommendedProductsBlockOptions = {
  matchKind?: ChatProductMatchKind
  missingExactMatch?: boolean
  now?: Date
  display?: CustomerMoneyDisplay
}

function buildMissingProductChatBlock(
  products: ChatRecommendedProduct[],
  now: Date,
  display?: CustomerMoneyDisplay
): string {
  if (products.length === 0) {
    return `
[NINCS PONTOS TERMÉKTALÁLAT]
A vásárló konkrét terméket keresett, de a katalógusban NINCS egyezés, és alternatívát sem adunk.
KÖTELEZŐ a vásárló nyelvén (lásd LANGUAGE LOCK):
- Mondd ki világosan: sajnos pontosan ilyen termék most nincs a kínálatunkban.
- TILOS kitalált terméknevet, árat, készletet vagy hamis találatot állítani.
- Ne állítsd, hogy megtaláltad a kért árucikket.
- Tereld a /termekek böngészéshez, vagy tegyél fel max. 1 célzott kérdést (szín, helyiség).
`.trim()
  }

  const lines = formatProductLines(products, now, display)
  return `
[NINCS PONTOS TERMÉKTALÁLAT — ALTERNATÍVÁK]
A vásárló konkrét terméket keresett, de PONTOS EGYEZÉS NINCS a katalógusban.
Az alábbi ${products.length} darab NEM a kért termék – csak Hozzá illő / helyettesítő ötlet.
A válaszod ALATT a chat felületen AUTOMATIKUSAN megjelennek a termékkártyák ezekhez.

KÖTELEZŐ a vásárló nyelvén (lásd LANGUAGE LOCK):
- Először mondd ki: sajnos pontosan ilyen terméket most nem találtál a kínálatunkban.
- Csak ezután ajánld a listát, és KÖTELEZŐEN jelezd, hogy ezek ALTERNATÍVÁK / hozzá illő termékek, mert a keresett árucikk jelenleg nem elérhető.
- NE állítsd be úgy, mintha ezek lennének, amit a vásárló eredetileg kért.
- Pontosan ezt a ${products.length} terméket említsd, a KATALÓGUSBELI PONTOS NÉVVEL.
- Ne találj ki más nevet (pl. „kényelmes párna”, „otthoni dekoráció” tilos, ha nincs ilyen a listában).
- A számozott listád hossza = ${products.length}. Minden tétel ÚJ SORON, 2–4 barátságos emojival.

${lines}
`.trim()
}

/** OpenAI system prompt blokk a találatokhoz – az AI szövegesen is hivatkozhasson rájuk. */
export function buildRecommendedProductsChatBlock(
  products: ChatRecommendedProduct[],
  options: RecommendedProductsBlockOptions = {}
): string {
  const matchKind = options.matchKind ?? 'keyword'
  const missingExactMatch = options.missingExactMatch ?? matchKind === 'alternatives'
  const now = options.now ?? new Date()
  const display = options.display

  if (missingExactMatch || matchKind === 'alternatives') {
    return buildMissingProductChatBlock(products, now, display)
  }

  if (products.length === 0) return ''

  const euroOnly = display ? usesEuroCopy(display.locale) : false
  const lines = formatProductLines(products, now, display)
  const browseNote =
    matchKind === 'catalog_browse'
      ? 'Ezek népszerű / általános ötletek (nem egy konkrét cikkszám keresése). Ha a vásárló ajándékot vagy ajánlást kért, tegyél fel EGY rövid kérdést: kinek szánja, és nagyjából milyen keretben gondolkodik.'
      : `A katalógusból ezek a releváns termékek jöttek ki (${products.length} db).`

  return `
[AJÁNLOTT TERMÉKEK A VÁSÁRLÓ KERESÉSÉHEZ]
${browseNote} A válaszod ALATT a chat felületen AUTOMATIKUSAN megjelennek az interaktív termékkártyák MINDEN lentebb listázott termékhez.
SOHA ne mondd, hogy „nem tudok termékeket mutatni”.
KÖTELEZŐ:
- Pontosan ezt a ${products.length} terméket említsd meg, a KATALÓGUSBELI PONTOS NÉVVEL (ahogy alább szerepel).
- Ne találj ki más nevet (pl. „kényelmes párna”, „otthoni dekoráció” tilos, ha nincs ilyen a listában).
- A számozott listád hossza = ${products.length} (minden ajánlott termékhez egy tétel és egy kártya).
- Minden tétel ÚJ SORON, üres sorral elválasztva, 2–4 barátságos emojival (🎁 ✨ 🏠 💚).
- Árat a fenti megjelenítési formában írd a vásárlónak.${euroOnly ? ' NE írj HUF-ot vagy Ft-ot.' : ''}

Példa (a köszöntést a LANGUAGE LOCK nyelvén írd, ne magyarul, ha a locale nem hu):

Hello! 🎁 Here are ${products.length} ideas:

1. ✨ [1. termék pontos neve a listából] – rövid indok.

2. 🏠 [2. termék pontos neve a listából] – rövid indok.
${products.length >= 3 ? '\n3. 💚 [3. termék pontos neve a listából] – rövid indok.\n' : ''}
Melyik tetszik?

${lines}
`.trim()
}
