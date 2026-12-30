import { NextResponse } from 'next/server'
import { getResponse, neutralChatFallback, neutralChatGreeting } from '@/lib/ai-assistant'
import { getTranslations, t } from '@/i18n/translations'
import type { Locale } from '@/i18n/locales'
import { rateLimit } from '@/lib/rate-limit'
import { hashClientIp, logChatQuestion } from '@/lib/chat-log'
import {
  getChatSettingsFromDb,
  getChatFallbackForLocale,
  type ChatSettings,
} from '@/lib/chat-settings'
import { runGulumenAssistantChat } from '@/lib/gulumen-ai/assistant'
import {
  formatVisitorDateTimeAnswer,
  getAiVisitorDateTimeContext,
  getCountryCodeFromRequest,
  resolveVisitorLocalTime,
} from '@/lib/visitor-time'
import {
  buildProductChatContextBlock,
  loadChatProductContext,
} from '@/lib/chat-product-context'
import {
  attachableChatProducts,
  buildRecommendedProductsChatBlock,
  isReferringToPriorProductRecommendation,
  isPriorRecommendationCartRequest,
  hasActivePriorCatalogContext,
  isProductSearchQueryInContext,
  isNonProductChatQuestion,
  shouldConsultPriorChatMessages,
  searchProductsForChat,
  verifyChatCatalogProductIds,
  verifyChatCatalogProducts,
  isGiftOrRecommendationQuery,
  type ChatRecommendedProduct,
} from '@/lib/chat-product-search'
import {
  buildChatLanguageLock,
  resolveChatLocale,
  isCasualChatGreeting,
  assistantReplyIgnoresLocale,
  wrapUserMessageForLocale,
} from '@/lib/chat-language'
import { isCatalogPropertyFollowUp, isContextualProductQuestion } from '@/lib/chat-shopping-intent'
import { applyPointsCopyPlaceholders } from '@/lib/display-money'
import { fetchEuroToHufRate } from '@/lib/euro-rate'
import { formatChatAssistantText } from '@/lib/chat-message-format'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { getDismissedProductIdsByUser } from '@/lib/product-dismiss'
import {
  buildChatVisitorNameBlock,
  resolveChatVisitorDisplayName,
} from '@/lib/chat-visitor-name'
import { checkVoiceSessionToken } from '@/lib/chat-voice-session'

function parsePriorProductIds(body: unknown): string[] {
  if (!body || typeof body !== 'object' || !Array.isArray((body as { priorProductIds?: unknown }).priorProductIds)) {
    return []
  }
  return (body as { priorProductIds: unknown[] }).priorProductIds
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 3)
}

export async function POST(request: Request) {
  const settings = await getChatSettingsFromDb()

  const limit = await rateLimit(request, { maxPerWindow: settings.rateLimitPerMinute })
  if (!limit.ok) {
    return NextResponse.json({ error: 'Túl sok kérés. Próbáld újra később.' }, { status: 429 })
  }
  const { getSession, resolveSessionUserId } = await import('@/lib/auth')
  const { checkGulumenAiDailyLimit } = await import('@/lib/gulumen-ai/limits')
  const chatSession = await getSession(request)
  const chatUserId = chatSession ? await resolveSessionUserId(chatSession) : null
  const daily = await checkGulumenAiDailyLimit('shop_chat', chatUserId)
  if (!daily.ok) {
    return NextResponse.json({ error: 'daily_limit', limit: daily.limit }, { status: 429 })
  }

  const MAX_MESSAGE_LENGTH = 2000
  const MAX_HISTORY_MESSAGES = 12
  try {
    const body = await request.json()
    const message = typeof body?.message === 'string' ? body.message.trim() : ''
    const voiceSessionToken =
      typeof body?.voiceSessionToken === 'string' ? body.voiceSessionToken.trim() : ''
    if (voiceSessionToken) {
      const voiceCheck = await checkVoiceSessionToken(voiceSessionToken)
      if (!voiceCheck.ok) {
        return NextResponse.json(
          {
            error: 'voice_session_ended',
            voiceSessionEnd: true,
            reason: voiceCheck.reason,
          },
          { status: 403 }
        )
      }
    }
    const locale = resolveChatLocale(body?.locale, request)
    const timezone = typeof body?.timezone === 'string' ? body.timezone.trim() : ''
    const productId = typeof body?.productId === 'string' ? body.productId.trim() : ''
    const productSlug = typeof body?.productSlug === 'string' ? body.productSlug.trim() : ''
    const countryCode = getCountryCodeFromRequest(request)
    const visitorTime = { locale, timezone: timezone || null, countryCode }
    const history = Array.isArray(body?.messages)
      ? body.messages
          .filter((m: unknown) => m && typeof m === 'object' && 'role' in m && 'text' in m)
          .slice(-MAX_HISTORY_MESSAGES)
          .map((m: { role: string; text: string }) => ({
            role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
            content: String(m.text).slice(0, MAX_MESSAGE_LENGTH),
          }))
      : []

    if (!message) {
      return NextResponse.json({ error: 'Üzenet kötelező' }, { status: 400 })
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: 'Túl hosszú üzenet' }, { status: 400 })
    }

    if (isCasualChatGreeting(message)) {
      return chatJsonResponse({
        text: neutralChatGreeting(locale),
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    const ipHash = hashClientIp(request)
    const session = await getSession(request)
    const chatUserId = session ? await resolveSessionUserId(session) : null
    const excludeProductIds = chatUserId ? await getDismissedProductIdsByUser(chatUserId) : []
    const priorProductIds = parsePriorProductIds(body)
    const priorUserMessages = history
      .filter((m: { role: 'user' | 'assistant'; content: string }) => m.role === 'user')
      .map((m: { role: 'user' | 'assistant'; content: string }) => m.content)
      .slice(-6)
    const lastAssistantText =
      [...history]
        .reverse()
        .find((m: { role: 'user' | 'assistant'; content: string }) => m.role === 'assistant')
        ?.content ?? ''

    const wantsPageProductFacts = Boolean(productId || productSlug) && isContextualProductQuestion(message)
    const activePriorCatalog = hasActivePriorCatalogContext(priorUserMessages)
    const explicitCatalogIntent = isProductSearchQueryInContext(message, priorUserMessages)
    const contextualRecommendation = shouldConsultPriorChatMessages(message, priorUserMessages)
    const priorProductReference =
      !isNonProductChatQuestion(message) &&
      activePriorCatalog &&
      priorProductIds.length > 0 &&
      (isReferringToPriorProductRecommendation(message) || isCatalogPropertyFollowUp(message))
    // A concrete question about the current item is answered from that item's
    // authoritative context, never by resurrecting a different prior suggestion.
    const allowProductSuggestions = !wantsPageProductFacts &&
      (explicitCatalogIntent || contextualRecommendation || priorProductReference)

    // Fail closed on conversational turns. Don't query or revive the catalog,
    // even if the UI sent old recommendations or the visitor is on a product page.
    let search = allowProductSuggestions
      ? await searchProductsForChat(message, {
          excludeProductIds,
          locale,
          priorUserMessages,
        })
      : { products: [], matchKind: 'none' as const, missingExactMatch: false }

    if (
      (search.products.length === 0 ||
        search.matchKind === 'alternatives' ||
        isPriorRecommendationCartRequest(message)) &&
      allowProductSuggestions &&
      priorProductReference
    ) {
      const revived = await verifyChatCatalogProductIds(
        priorProductIds.filter((id) => !excludeProductIds.includes(id)),
        locale
      )
      if (revived.length > 0) {
        search = {
          products: revived,
          matchKind: 'keyword',
          missingExactMatch: false,
        }
      }
    }

    const verifiedProducts = await verifyChatCatalogProducts(search.products, locale)
    const recommendedProducts = attachableChatProducts(search, verifiedProducts)

    void logChatQuestion({
      question: message,
      locale,
      ipHash,
      missingProductSearch: search.missingExactMatch,
    })

    if (process.env.OPENAI_API_KEY?.trim()) {
      const nowContext = await getAiVisitorDateTimeContext(visitorTime)
      const fx = await fetchEuroToHufRate()
      const moneyDisplay = { locale, rate: fx.rate }
      const product = wantsPageProductFacts
        ? await loadChatProductContext({
            productId: productId || null,
            productSlug: productSlug || null,
          })
        : null
      const productContext = product
        ? buildProductChatContextBlock(product, new Date(), moneyDisplay)
        : ''
      const recommendationsContext =
        recommendedProducts.length > 0
          ? buildRecommendedProductsChatBlock(recommendedProducts, {
              matchKind: search.matchKind,
              missingExactMatch: search.missingExactMatch,
              display: moneyDisplay,
            })
          : search.missingExactMatch
            ? buildRecommendedProductsChatBlock([], {
                matchKind: 'none',
                missingExactMatch: true,
                display: moneyDisplay,
              })
            : ''
      const visitorDisplayName = await resolveChatVisitorDisplayName(request)
      const visitorNameContext = buildChatVisitorNameBlock(visitorDisplayName)
      const languageLock = buildChatLanguageLock(locale)

      const ai = await runGulumenAssistantChat({
        locale,
        settings,
        userId: chatUserId,
        ragQuery: message,
        includeCatalogKnowledge: allowProductSuggestions,
        extraSystemBlocks: [
          languageLock,
          nowContext,
          visitorNameContext,
          productContext,
          recommendationsContext,
          allowProductSuggestions && (search.matchKind === 'catalog_browse' || isGiftOrRecommendationQuery(message))
            ? 'Ha a vásárló ajándékot vagy általános ajánlást kért, ajánlj a megadott katalógustermékekből, és tegyél fel egy rövid kérdést: kinek szánja, és nagyjából milyen keretben gondolkodik. Soha ne találj ki terméket, árat vagy készletet.'
            : '',
          'Az árakat a kontextusban megadott megjelenítési formában írd (HU: Ft, egyéb: €). Ha az ár euróban van, ne írj HUF-ot vagy Ft-ot.',
          buildChatRecommendationPolicy(allowProductSuggestions, Boolean(product)),
          languageLock,
        ],
        messages: [
          ...history,
          { role: 'user', content: wrapUserMessageForLocale(message, locale) },
        ],
      })

      if (ai.ok) {
        let formatted = formatChatAssistantText(ai.text)
        if (
          allowProductSuggestions &&
          assistantAlreadyUsedMissingProduct(lastAssistantText, locale) &&
          assistantAlreadyUsedMissingProduct(formatted, locale)
        ) {
          formatted =
            recommendedProducts.length > 0
              ? `${t(getTranslations(locale), search.missingExactMatch ? 'ai.missingProductWithAlternatives' : 'ai.giftRecommend')}\n${formatFallbackProductNames(recommendedProducts)}\n\n${t(getTranslations(locale), 'ai.giftRecommendQuestion')}`
              : t(getTranslations(locale), 'ai.missingProductFollowUp')
        }
        if (assistantReplyIgnoresLocale(formatted, locale)) {
          return fallbackResponse(
            message,
            locale,
            settings,
            visitorTime,
            recommendedProducts,
            search.missingExactMatch,
            search.matchKind,
            lastAssistantText,
            allowProductSuggestions,
            wantsPageProductFacts
          )
        }
        const escalate = /emberi ügyintéző|továbbítom|chargeback|jogi ügy/i.test(formatted)
        return chatJsonResponse({
          text: withMissingProductLeadIn(
            formatted,
            locale,
            search,
            recommendedProducts,
            lastAssistantText
          ),
          escalate,
          products: recommendedProducts,
          matchKind: search.matchKind,
          missingExactMatch: search.missingExactMatch,
        })
      }
    }

    return fallbackResponse(
      message,
      locale,
      settings,
      visitorTime,
      recommendedProducts,
      search.missingExactMatch,
      search.matchKind,
      lastAssistantText,
      allowProductSuggestions,
      wantsPageProductFacts
    )
  } catch {
    return NextResponse.json(
      { error: 'A válasz generálása sikertelen. Próbáld újra.' },
      { status: 500 }
    )
  }
}

/**
 * Turn-local policy goes after the handbook and knowledge blocks without
 * resetting any administrator-managed settings or global prompt revisions.
 */
function buildChatRecommendationPolicy(allowProductSuggestions: boolean, hasPageProduct: boolean): string {
  if (allowProductSuggestions) {
    return '[CURRENT TURN: EXPLICIT SHOPPING REQUEST] Answer the customer’s actual request. Use only verified catalog facts and the supplied recommendation list; no extra or invented products, prices, stock, deals, or unsolicited cross-sell. If the customer asks about an item, answer the question first.'
  }
  return [
    '[CURRENT TURN: CONVERSATION / NO PRODUCT RECOMMENDATIONS — REQUIRED]',
    'The latest customer message does NOT request shopping recommendations. Answer its actual topic naturally and helpfully, including everyday conversation, general questions, feedback and customer service. Do not recommend, promote, list, sell or offer products, discounts, related items, new arrivals, shop-browsing or checkout calls to action. Do not ask shopping-preference questions or add a sales pitch to the closing. Earlier product suggestions, catalog knowledge, the current page and handbook sales examples do not override this rule. If the customer explicitly asks not to receive recommendations, respect it. Ask a neutral clarifying question only if needed. Do not invent catalog facts.',
    hasPageProduct
      ? 'The customer asked about the current item; answer that factual question from the supplied item context, without recommending other items or promoting a purchase.'
      : 'Do not interpret the absence of a recommendation list as a missing product; it is a normal conversation turn.',
    'Keep all existing safety, privacy, order, support, accuracy and language rules.',
  ].join('\\n')
}

function isDateTimeQuestion(message: string): boolean {
  const msg = message.toLowerCase()
  return (
    /\b(hányadika|hányadikán|milyen nap|mi a dátum|hány óra|mennyi az idő|mi az idő|hány perc)\b/i.test(
      msg
    ) ||
    /\b(what (day|date|time)|current (date|time)|what'?s the (date|time))\b/i.test(msg) ||
    /\b(welcher tag|welches datum|wie spät|uhrzeit)\b/i.test(msg) ||
    /\b(ce dată|ce zi|cât e ceasul|ora exactă)\b/i.test(msg)
  )
}

function withMissingProductLeadIn(
  text: string,
  locale: Locale,
  search: { missingExactMatch: boolean; products: ChatRecommendedProduct[] },
  attachable: ChatRecommendedProduct[],
  lastAssistantText = ''
): string {
  if (!search.missingExactMatch) return text
  if (assistantAlreadyUsedMissingProduct(lastAssistantText, locale)) return text
  const dict = getTranslations(locale)
  const lead = t(dict, 'ai.missingProduct')
  const already =
    /not found|couldn't find|keine.*gefunden|nicht gefunden|nu am găsit|sajnos pontosan|nincs a kínálat|nicht der gesuchte|kínálatunkban/i.test(
      text
    )
  if (already) return text
  if (attachable.length > 0) return text
  return `${lead}\n\n${text}`
}

function formatFallbackProductNames(products: ChatRecommendedProduct[]): string {
  return products
    .slice(0, 3)
    .map((p, i) => `${i + 1}. ${p.name}`)
    .join('\n')
}

function assistantAlreadyUsedMissingProduct(lastAssistantText: string, locale: Locale): boolean {
  if (!lastAssistantText.trim()) return false
  const canned = t(getTranslations(locale), 'ai.missingProduct')
  return lastAssistantText.includes(canned)
}

function chatJsonResponse(payload: {
  text: string
  escalate?: boolean
  products?: ChatRecommendedProduct[]
  matchKind?: string
  missingExactMatch?: boolean
}) {
  const products = (payload.products ?? []).slice(0, 3)
  const productIds = products.map((p) => p.id).filter(Boolean)
  return NextResponse.json({
    text: formatChatAssistantText(payload.text),
    escalate: !!payload.escalate,
    matchKind: payload.matchKind ?? 'none',
    missingExactMatch: !!payload.missingExactMatch,
    ...(productIds.length > 0 ? { productIds, products } : {}),
  })
}

async function fallbackResponse(
  userMessage: string,
  locale: Locale,
  settings: ChatSettings,
  visitorTime: { locale: Locale; timezone: string | null; countryCode: string | null },
  recommendedProducts: ChatRecommendedProduct[] = [],
  missingExactMatch = false,
  matchKind = 'none',
  lastAssistantText = '',
  allowProductSuggestions = false,
  wantsPageProductFacts = false
) {
  if (isDateTimeQuestion(userMessage)) {
    const local = await resolveVisitorLocalTime(visitorTime)
    return chatJsonResponse({
      text: formatVisitorDateTimeAnswer(local, locale),
      escalate: false,
      matchKind,
      missingExactMatch,
    })
  }
  const dict = getTranslations(locale)
  const names = formatFallbackProductNames(recommendedProducts)
  const repeatedRefusal = assistantAlreadyUsedMissingProduct(lastAssistantText, locale)

  if (
    recommendedProducts.length > 0 &&
    (matchKind === 'catalog_browse' || isGiftOrRecommendationQuery(userMessage)) &&
    !missingExactMatch
  ) {
    return chatJsonResponse({
      text: `${t(dict, 'ai.giftRecommend')}\n${names}\n\n${t(dict, 'ai.giftRecommendQuestion')}`,
      escalate: false,
      products: recommendedProducts,
      matchKind: matchKind === 'none' ? 'catalog_browse' : matchKind,
      missingExactMatch: false,
    })
  }

  if (missingExactMatch) {
    if (recommendedProducts.length > 0) {
      return chatJsonResponse({
        text: `${t(dict, 'ai.missingProductWithAlternatives')}\n${names}`,
        escalate: false,
        products: recommendedProducts,
        matchKind: 'alternatives',
        missingExactMatch: true,
      })
    }
    return chatJsonResponse({
      text: repeatedRefusal ? t(dict, 'ai.missingProductFollowUp') : t(dict, 'ai.missingProduct'),
      escalate: false,
      matchKind: 'none',
      missingExactMatch: true,
    })
  }

  const { textKey, escalate } = getResponse(userMessage, {
    allowProductSuggestions,
    productName: wantsPageProductFacts ? 'current product' : undefined,
  })
  const neutral = neutralChatFallback(
    userMessage, locale, textKey, allowProductSuggestions, wantsPageProductFacts
  )
  if (neutral !== null) {
    return chatJsonResponse({ text: neutral, escalate, matchKind: 'none', missingExactMatch: false })
  }
  const rate = (await fetchEuroToHufRate()).rate
  if (textKey === 'ai.default') {
    const text = applyPointsCopyPlaceholders(
      getChatFallbackForLocale(settings, locale),
      locale,
      rate
    )
    return chatJsonResponse({
      text: repeatedRefusal && text.includes(t(dict, 'ai.missingProduct'))
        ? t(dict, 'ai.missingProductFollowUp')
        : text,
      escalate,
      products: recommendedProducts,
      matchKind,
      missingExactMatch,
    })
  }
  const text = applyPointsCopyPlaceholders(t(dict, textKey), locale, rate)
  return chatJsonResponse({
    text,
    escalate,
    products: recommendedProducts,
    matchKind,
    missingExactMatch,
  })
}