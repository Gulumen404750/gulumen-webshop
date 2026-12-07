import type { TranslationLocale } from '@/lib/translation-provider'

/** Közzétételkor: eredeti nyelv felismerése a hirdető szövegéből (heurisztika, API nélkül). */
export function detectAuctionListingSourceLocale(title: string, description: string): TranslationLocale {
  const text = `${title} ${description}`.toLowerCase()
  if (/[ăâîșț]/.test(text) || /\b(pentru|este|sau|nou|marime)\b/.test(text)) return 'ro'
  if (/[äöüß]/.test(text) || /\b(und|der|die|das|mit|größe)\b/.test(text)) return 'de'
  if (/[őű]/.test(text) || /\b(és|egy|hogy|nagy|fekete|hátizsák|táska|állapot)\b/.test(text)) return 'hu'
  if (/\b(the|and|for|with|black|backpack|bag|condition)\b/.test(text)) return 'en'
  return 'hu'
}