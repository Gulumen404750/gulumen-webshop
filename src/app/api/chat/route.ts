import { NextResponse } from 'next/server'
import { getResponse } from '@/lib/ai-assistant'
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
  searchProductsForChat,
  verifyChatCatalogProductIds,
  verifyChatCatalogProducts,
  isGiftOrRecommendationQuery,
  isOwnOrderStatusQuestion,
  loadActiveChatCatalogNames,
  type ChatRecommendedProduct,
} from '@/lib/chat-product-search'
import {
  buildChatReplyFromRecommendedProductNames,
  enforceChatReplyProductNames,
  formatChatRecommendedProductNames,
  isChatRecommendationTurn,
} from '@/lib/chat-reply-product-guard'
import {
  buildChatLanguageLock,
  resolveChatLocale,
  isCasualChatGreeting,
  assistantReplyIgnoresLocale,
  wrapUserMessageForLocale,
} from '@/lib/chat-language'
import { applyPointsCopyPlaceholders } from '@/lib/display-money'
import { fetchEuroToHufRate } from '@/lib/euro-rate'
import { formatChatAssistantText } from '@/lib/chat-message-format'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { getDismissedProductIdsByUser } from '@/lib/product-dismiss'
import {
  buildChatVisitorNameBlock,
  resolveChatVisitorDisplayName,
} from '@/lib/chat-visitor-name'
import { isProductListAsk, isShippingFeeQuestion, mentionsShipping } from '@/lib/chat-message-intent'
import { buildShippingFeeReply, hasUnknownShippingAmount } from '@/lib/chat-shipping-answer'
import { getFreeShippingRulesFromDb } from '@/lib/shipping/free-shipping-settings-db'
import { checkVoiceSessionToken } from '@/lib/chat-voice-session'
import {
  buildConversationSystemBlock,
  buildEmpathyLeadIn,
  buildOwnOrderStatusReply,
  buildSupportFallbackReply,
  resolveChatSupportTurnKind,
  shouldSuppressProductCards,
} from '@/lib/chat-conversation-mode'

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
      const dict = getTranslations(locale)
      return chatJsonResponse({
        text: t(dict, 'ai.greeting'),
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
      .slice(-2)
    const lastAssistantText =
      [...history]
        .reverse()
        .find((m: { role: 'user' | 'assistant'; content: string }) => m.role === 'assistant')
        ?.content ?? ''
    const supportTurnKind = resolveChatSupportTurnKind(message, priorUserMessages)
    const suppressCards = shouldSuppressProductCards(message, priorUserMessages)

    let search = suppressCards
      ? { products: [], matchKind: 'none' as const, missingExactMatch: false }
      : await searchProductsForChat(message, {
          excludeProductIds,
          locale,
          priorUserMessages,
          priorProductIds,
        })

    if (
      !suppressCards &&
      (search.products.length === 0 ||
        search.matchKind === 'alternatives' ||
        isPriorRecommendationCartRequest(message)) &&
      isReferringToPriorProductRecommendation(message) &&
      priorProductIds.length > 0
    ) {
      const revived = await verifyChatCatalogProductIds(priorProductIds, locale)
      if (revived.length > 0) {
        search = {
          products: revived,
          matchKind: 'keyword',
          missingExactMatch: false,
        }
      }
    }

    const verifiedProducts = suppressCards
      ? []
      : await verifyChatCatalogProducts(search.products, locale)
    const recommendedProducts = suppressCards
      ? []
      : attachableChatProducts(search, verifiedProducts)

    void logChatQuestion({
      question: message,
      locale,
      ipHash,
      missingProductSearch: search.missingExactMatch,
    })

    if (supportTurnKind === 'crisis') {
      const crisisText = buildSupportFallbackReply({
        kind: 'crisis',
        message,
        locale,
        countryCode,
      })
      return chatJsonResponse({
        text: crisisText ?? '',
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    if (isOwnOrderStatusQuestion(message)) {
      const rate = (await fetchEuroToHufRate()).rate
      const shippingRules = applyPointsCopyPlaceholders(
        t(getTranslations(locale), 'ai.shipping'),
        locale,
        rate
      )
      return chatJsonResponse({
        text: buildOwnOrderStatusReply(locale, shippingRules, message),
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    if (
      supportTurnKind === 'cancellation' ||
      supportTurnKind === 'complaint' ||
      supportTurnKind === 'frustration'
    ) {
      const supportText = buildSupportFallbackReply({
        kind: supportTurnKind,
        message,
        locale,
        countryCode,
      })
      return chatJsonResponse({
        text: supportText ?? '',
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    if (supportTurnKind === 'material' && suppressCards) {
      const supportText = buildSupportFallbackReply({
        kind: 'material',
        message,
        locale,
        countryCode,
      })
      return chatJsonResponse({
        text: supportText ?? '',
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    const shippingFeeReply = mentionsShipping(message) || isShippingFeeQuestion(message)
      ? buildShippingFeeReply({
          locale,
          rate: (await fetchEuroToHufRate()).rate,
          rules: await getFreeShippingRulesFromDb(),
          countryCode,
        })
      : ''
    if (recommendedProducts.length === 0 && isShippingFeeQuestion(message)) {
      return chatJsonResponse({
        text: shippingFeeReply,
        escalate: false,
        matchKind: 'none',
        missingExactMatch: false,
      })
    }

    if (process.env.OPENAI_API_KEY?.trim()) {
      const nowContext = await getAiVisitorDateTimeContext(visitorTime)
      const fx = await fetchEuroToHufRate()
      const moneyDisplay = { locale, rate: fx.rate }
      const product = await loadChatProductContext({
        productId: productId || null,
        productSlug: productSlug || null,
      })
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
        extraSystemBlocks: [
          languageLock,
          nowContext,
          visitorNameContext,
          productContext,
          recommendationsContext,
          suppressCards
            ? ''
            : isChatRecommendationTurn({
                  matchKind: search.matchKind,
                  missingExactMatch: search.missingExactMatch,
                  giftOrRecommendationQuery: isGiftOrRecommendationQuery(message),
                })
              ? 'Ha a vásárló ajándékot, helyette-folytatást vagy általános ajánlást kért, vagy nincs pontos találat: csak egy rövid bevezető mondatot és egy kérdést írj. Ne nevezz meg terméket, ne írj listát, félkövér szöveget vagy idézett nevet. A terméklistát a szerver írja a csatolt kártyákból. Soha ne találj ki terméket, árat vagy készletet.'
              : '',
          buildConversationSystemBlock(supportTurnKind, countryCode),
          'Az árakat a kontextusban megadott megjelenítési formában írd (HU: Ft, egyéb: €). Ha az ár euróban van, ne írj HUF-ot vagy Ft-ot.',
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
          !suppressCards &&
          assistantAlreadyUsedMissingProduct(lastAssistantText, locale) &&
          assistantAlreadyUsedMissingProduct(formatted, locale)
        ) {
          formatted =
            recommendedProducts.length > 0
              ? buildChatReplyFromRecommendedProductNames(
                  recommendedProducts,
                  locale,
                  search.missingExactMatch
                )
              : t(getTranslations(locale), 'ai.missingProductFollowUp')
        }
        if (
          supportTurnKind === 'identity' &&
          !/\b(AI|mesterséges intelligencia|assistant|asszisztens|KI-Assistent|asistent AI)\b/i.test(
            formatted
          )
        ) {
          formatted =
            buildSupportFallbackReply({
              kind: 'identity',
              message,
              locale,
              countryCode,
            }) ?? formatted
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
            priorUserMessages
          )
        }
        const withLeadIn = suppressCards
          ? formatted
          : withMissingProductLeadIn(
              formatted,
              locale,
              search,
              recommendedProducts,
              lastAssistantText
            )
        const catalogNames =
          !suppressCards && recommendedProducts.length > 0
            ? await loadActiveChatCatalogNames(locale)
            : []
        const recommendationRequest =
          !suppressCards &&
          isChatRecommendationTurn({
            matchKind: search.matchKind,
            missingExactMatch: search.missingExactMatch,
            giftOrRecommendationQuery: isGiftOrRecommendationQuery(message),
          })
        const shippingRate = (await fetchEuroToHufRate()).rate
        const shippingText = applyPointsCopyPlaceholders(
          t(getTranslations(locale), 'ai.shipping'),
          locale,
          shippingRate
        )
        const guardedNames = suppressCards
          ? withLeadIn
          : enforceChatReplyProductNames({
              text: withLeadIn,
              allowedProducts: recommendedProducts,
              catalogNames,
              locale,
              missingExactMatch: search.missingExactMatch,
              recommendationRequest,
              productListRequest: search.matchKind === 'keyword' && isProductListAsk(message),
              userMessage: message,
              shippingText,
            })
        // Kártya nélküli szállítási kérdésnél a modell nem írhat a bolt szabályain kívüli összeget.
        const guarded =
          shippingFeeReply &&
          recommendedProducts.length === 0 &&
          hasUnknownShippingAmount(guardedNames, shippingFeeReply)
            ? shippingFeeReply
            : guardedNames
        const escalate = /emberi ügyintéző|továbbítom|chargeback|jogi ügy/i.test(guarded)
        return chatJsonResponse({
          text: guarded,
          escalate,
          products: suppressCards ? [] : recommendedProducts,
          matchKind: suppressCards ? 'none' : search.matchKind,
          missingExactMatch: suppressCards ? false : search.missingExactMatch,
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
      priorUserMessages
    )
  } catch {
    return NextResponse.json(
      { error: 'A válasz generálása sikertelen. Próbáld újra.' },
      { status: 500 }
    )
  }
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
  return formatChatRecommendedProductNames(products)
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
  priorUserMessages: string[] = []
) {
  const supportKind = resolveChatSupportTurnKind(userMessage, priorUserMessages)
  const supportText = buildSupportFallbackReply({
    kind: supportKind,
    message: userMessage,
    locale,
    countryCode: visitorTime.countryCode,
  })
  if (supportText) {
    return chatJsonResponse({
      text: supportText,
      escalate: false,
      matchKind: 'none',
      missingExactMatch: false,
    })
  }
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
  const empathyLead = buildEmpathyLeadIn(userMessage, locale)
  const withEmpathy = (text: string) => (empathyLead ? `${empathyLead}\n\n${text}` : text)

  const recommendationRequest =
    recommendedProducts.length > 0 &&
    isChatRecommendationTurn({
      matchKind,
      missingExactMatch,
      giftOrRecommendationQuery: isGiftOrRecommendationQuery(userMessage),
    })
  if (recommendationRequest) {
    const shippingRate = (await fetchEuroToHufRate()).rate
    const shippingText = applyPointsCopyPlaceholders(
      t(dict, 'ai.shipping'),
      locale,
      shippingRate
    )
    return chatJsonResponse({
      text: enforceChatReplyProductNames({
        text: `${t(dict, 'ai.giftRecommend')}\n${names}\n\n${t(dict, 'ai.giftRecommendQuestion')}`,
        allowedProducts: recommendedProducts,
        locale,
        missingExactMatch,
        recommendationRequest: true,
        userMessage,
        shippingText,
      }),
      escalate: false,
      products: recommendedProducts,
      matchKind: matchKind === 'none' ? 'catalog_browse' : matchKind,
      missingExactMatch,
    })
  }

  if (missingExactMatch) {
    if (recommendedProducts.length > 0) {
      return chatJsonResponse({
        text: withEmpathy(`${t(dict, 'ai.missingProductWithAlternatives')}\n${names}`),
        escalate: false,
        products: recommendedProducts,
        matchKind: 'alternatives',
        missingExactMatch: true,
      })
    }
    return chatJsonResponse({
      text: withEmpathy(
        repeatedRefusal ? t(dict, 'ai.missingProductFollowUp') : t(dict, 'ai.missingProduct')
      ),
      escalate: false,
      matchKind: 'none',
      missingExactMatch: true,
    })
  }

  const { textKey, escalate } = getResponse(userMessage)
  const rate = (await fetchEuroToHufRate()).rate
  if (textKey === 'ai.default') {
    const text = applyPointsCopyPlaceholders(
      getChatFallbackForLocale(settings, locale),
      locale,
      rate
    )
    return chatJsonResponse({
      text: withEmpathy(
        repeatedRefusal && text.includes(t(dict, 'ai.missingProduct'))
          ? t(dict, 'ai.missingProductFollowUp')
          : text
      ),
      escalate,
      products: recommendedProducts,
      matchKind,
      missingExactMatch,
    })
  }
  const text = applyPointsCopyPlaceholders(t(dict, textKey), locale, rate)
  return chatJsonResponse({
    text: withEmpathy(text),
    escalate,
    products: recommendedProducts,
    matchKind,
    missingExactMatch,
  })
}