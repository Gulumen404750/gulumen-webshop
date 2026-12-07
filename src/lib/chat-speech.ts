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

export type SpeakResult = { cancelled: boolean }

let activeSpeakCancel: (() => void) | null = null

export function stopAllSpeechSynthesis(): void {
  activeSpeakCancel?.()
  activeSpeakCancel = null
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()
}

/** True when transcript likely echoes TTS of the given spoken line (not a user barge-in). */
/** Összefűzi a végleges (isFinal) felismerési sorokat — Android gyakran több sorban küldi. */
export function mergeSpeechRecognitionFinalTranscript(
  results: SpeechRecognitionResultList,
  fromIndex = 0
): string {
  const parts: string[] = []
  for (let i = fromIndex; i < results.length; i++) {
    const row = results[i]
    if (!row?.isFinal) continue
    const t = row[0]?.transcript?.trim() ?? ''
    if (t) parts.push(t)
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

/** Utolsó nem-végleges sor a felismert szövegből (barge-in közben). */
export function latestSpeechRecognitionInterim(
  results: SpeechRecognitionResultList,
  fromIndex: number
): string {
  let interim = ''
  for (let i = fromIndex; i < results.length; i++) {
    const row = results[i]
    if (!row || row.isFinal) continue
    const t = row[0]?.transcript?.trim() ?? ''
    if (t) interim = t
  }
  return interim
}

export function speechTranscriptLikelyEcho(transcript: string, spokenText: string, charIndex: number): boolean {
  const t = transcript.trim().toLowerCase()
  if (t.length < 2) return true
  const full = spokenText.toLowerCase()
  if (!full.includes(t)) return false
  // TTS elején a boundary gyakran 0 – a saját felolvasás visszhangja teljes prefixként jön.
  if (charIndex < 24) {
    const head = full.slice(0, Math.min(full.length, 100))
    if (head.includes(t) && t.length >= 3) return true
  }
  const from = Math.max(0, charIndex - 30)
  const windowText = spokenText.slice(from, Math.min(spokenText.length, charIndex + 120)).toLowerCase()
  return windowText.includes(t)
}

export function speakChatText(text: string, locale: Locale): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve({ cancelled: false })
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
    const finish = (cancelled: boolean) => {
      if (settled) return
      settled = true
      if (activeSpeakCancel === cancel) activeSpeakCancel = null
      resolve({ cancelled })
    }
    const cancel = () => finish(true)
    activeSpeakCancel = cancel

    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)

    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  })
}

export function speakChatTextWithProgress(
  text: string,
  locale: Locale,
  onCharIndex: (index: number) => void
): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve({ cancelled: false })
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

    utterance.onboundary = (event) => {
      if (typeof event.charIndex === 'number') onCharIndex(event.charIndex)
    }

    let settled = false
    const finish = (cancelled: boolean) => {
      if (settled) return
      settled = true
      if (activeSpeakCancel === cancel) activeSpeakCancel = null
      resolve({ cancelled })
    }
    const cancel = () => finish(true)
    activeSpeakCancel = cancel

    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)

    onCharIndex(0)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  })
}