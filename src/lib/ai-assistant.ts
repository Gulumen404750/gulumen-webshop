/**
 * Gulumen AI Assistant – rule-based behavior.
 * Returns translation keys (ai.*) so the UI shows the response in the selected locale.
 * Never asks for card/ID/passwords. Handover to human on: legal threats, aggression, authenticity accusations.
 */

import type { Locale } from '@/i18n/locales'
import { hasExplicitCatalogIntent, isContextualProductQuestion, declinesProductRecommendations } from '@/lib/chat-shopping-intent'

export type AIResponseKey =
  | 'ai.handover'
  | 'ai.noCard'
  | 'ai.payment'
  | 'ai.shipping'
  | 'ai.returns'
  | 'ai.authenticity'
  | 'ai.register'
  | 'ai.complaint'
  | 'ai.productQuestion'
  | 'ai.recommend'
  | 'ai.thanks'
  | 'ai.default'

export function getResponse(
  userMessage: string,
  context?: { productName?: string; allowProductSuggestions?: boolean }
): { textKey: AIResponseKey; escalate?: boolean } {
  const msg = userMessage.toLowerCase().trim()
  const allowProductSuggestions = context?.allowProductSuggestions ?? hasExplicitCatalogIntent(userMessage)

  // Escalate: legal, aggressive, authenticity accusation
  if (
    /\b(ügyvéd|jogász|per|jogi|fenyeget|súlyosan kifogásol)\b/i.test(msg) ||
    /\b(lawyer|legal|sue|court|threat)\b/i.test(msg) ||
    /\b(anwalt|gericht|klage|droh)\b/i.test(msg) ||
    /\b(hamis|hamisítvány|fake|counterfeit|fälschung)\b/i.test(msg) ||
    /\b(aggressiv|aggressive|fenyegetés|threat)\b/i.test(msg)
  ) {
    return { textKey: 'ai.handover', escalate: true }
  }

  if (
    /\b(kártya|kártyaszám|cvv|jelszó|személyi|pass)\b/i.test(msg) ||
    /\b(card number|cvv|password|id)\b/i.test(msg) ||
    /\b(kartennummer|passwort)\b/i.test(msg)
  ) {
    return { textKey: 'ai.noCard' }
  }

  if (/\b(fizetés|fizetni|kártyás|how to pay|payment|zahlung)\b/i.test(msg)) {
    return { textKey: 'ai.payment' }
  }

  if (/\b(szállítás|feladás|mikor érkezik|shipping|delivery|versand|lieferung)\b/i.test(msg)) {
    return { textKey: 'ai.shipping' }
  }

  if (/\b(visszaküld|visszatérít|refund|return|rückgabe|rückerstattung)\b/i.test(msg)) {
    return { textKey: 'ai.returns' }
  }

  if (/\b(eredeti|autentikus|authenticity|echt|original)\b/i.test(msg)) {
    return { textKey: 'ai.authenticity' }
  }

  if (/\b(regisztrál|kupon|coupon|registrier|anmelden)\b/i.test(msg)) {
    return { textKey: 'ai.register' }
  }

  if (/\b(panasz|reklamáció|complaint|beschwerde|problem|probléma)\b/i.test(msg)) {
    return { textKey: 'ai.complaint' }
  }

  if (allowProductSuggestions && /\b(ajánl|javasol|recommend|empfehl|mit vegyek|what to buy)\b/i.test(msg)) {
    return { textKey: 'ai.recommend' }
  }

  if (
    /\b(ár|price|preis|állapot|condition|zustand|raktáron|stock|méret|size|größe)\b/i.test(msg) &&
    context?.productName
  ) {
    return { textKey: 'ai.productQuestion' }
  }

  if (allowProductSuggestions && /\b(ár|price|preis|állapot|condition|raktáron|méret|size)\b/i.test(msg)) {
    return { textKey: 'ai.productQuestion' }
  }

  if (/\b(köszönöm|bye|viszontlátásra|thanks|danke|tschüss)\b/i.test(msg)) {
    return { textKey: 'ai.thanks' }
  }

  return { textKey: 'ai.default' }
}


/** Neutral greeting and degraded-network/AI-free text, with no unsolicited CTA. */
const CONVERSATION_COPY: Record<Locale, { greeting: string; fallback: string; decline: string }> = {
  hu: {
    greeting: 'Szia! Miben segíthetek?',
    fallback: 'Szívesen beszélgetek veled. Most csak korlátozottan tudok válaszolni; mondd el, miben segíthetek.',
    decline: 'Rendben, nem ajánlok termékeket. Miben segíthetek?',
  },
  en: {
    greeting: 'Hi! How can I help?',
    fallback: 'I’m happy to chat. My replies are limited right now; tell me what you would like help with.',
    decline: 'Of course, I won’t recommend products. How can I help?',
  },
  de: {
    greeting: 'Hallo! Wobei kann ich dir helfen?',
    fallback: 'Ich unterhalte mich gern mit dir. Meine Antworten sind gerade eingeschränkt; sag mir, wobei ich dir helfen kann.',
    decline: 'Klar, ich empfehle keine Produkte. Wobei kann ich dir helfen?',
  },
  ro: {
    greeting: 'Bună! Cu ce te pot ajuta?',
    fallback: 'Cu drag stau de vorbă cu tine. Momentan pot răspunde doar limitat; spune-mi cu ce te pot ajuta.',
    decline: 'Sigur, nu îți recomand produse. Cu ce te pot ajuta?',
  },
}

export function neutralChatGreeting(locale: Locale): string {
  return CONVERSATION_COPY[locale].greeting
}

/** Preserve existing support responses; generic fallback never promotes the shop. */
export function neutralChatFallback(
  message: string,
  locale: Locale,
  textKey: AIResponseKey,
  allowProductSuggestions = hasExplicitCatalogIntent(message),
  hasProductContext = false
): string | null {
  if (textKey !== 'ai.default' && textKey !== 'ai.recommend' && textKey !== 'ai.productQuestion') {
    return null
  }
  if (allowProductSuggestions || (hasProductContext && isContextualProductQuestion(message))) {
    return null
  }
  return declinesProductRecommendations(message)
    ? CONVERSATION_COPY[locale].decline
    : CONVERSATION_COPY[locale].fallback
}
