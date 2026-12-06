import type { Locale } from '@/i18n/locales'
import { parseChatTextParts } from '@/lib/chat-message-format'

export const VOICE_GREETING_HU = 'Helló, Guluman vagyok. Miben segíthetek?'

const SPEECH_LANG: Record<Locale, string> = {
  hu: 'hu-HU',
  en: 'en-US',
  de: 'de-DE',
  ro: 'ro-RO',
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognition) | null {
  if (typeof window === 'undefined') return null
  const w = window as Window &
    typeof globalThis & {
      webkitSpeechRecognition?: new () => SpeechRecognition
    }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function isBrowserVoiceConversationSupported(): boolean {
  if (typeof window === 'undefined') return false
  return getSpeechRecognitionCtor() !== null && 'speechSynthesis' in window
}

export function chatTextToSpeechPlain(text: string, maxLen = 900): string {
  const parts = parseChatTextParts(text)
  const plain = parts
    .filter((p) => p.type !== 'break')
    .map((p) => p.value)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= maxLen) return plain
  return `${plain.slice(0, maxLen - 1).trim()}…`
}

export function stopAllSpeechSynthesis(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()
}

export function speakChatText(text: string, locale: Locale): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve()
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = SPEECH_LANG[locale] ?? 'hu-HU'
    utterance.rate = 1
    utterance.pitch = 1

    const voices = window.speechSynthesis.getVoices()
    const preferred = voices.find(
      (v) => v.lang.startsWith(locale === 'hu' ? 'hu' : locale) && !v.localService
    )
    if (preferred) utterance.voice = preferred

    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }
    utterance.onend = finish
    utterance.onerror = finish

    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  })
}