import type { Locale } from '@/i18n/locales'
import { parseChatTextParts } from '@/lib/chat-message-format'

export const VOICE_GREETING_HU = 'Helló, Guluman vagyok. Miben segíthetek?'

export const VOICE_GREETING: Record<Locale, string> = {
  hu: VOICE_GREETING_HU,
  en: 'Hello, I am Guluman. How can I help?',
  de: 'Hallo, ich bin Guluman. Wie kann ich helfen?',
  ro: 'Salut, sunt Guluman. Cu ce te pot ajuta?',
}

export function voiceGreetingForLocale(locale: Locale | string | null | undefined): string {
  if (locale === 'en' || locale === 'de' || locale === 'ro' || locale === 'hu') {
    return VOICE_GREETING[locale]
  }
  return VOICE_GREETING_HU
}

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

/** Felolvasás után ennyi ideig még szűrjük a mikrofon visszhangját (ms). */
export const POST_TTS_ECHO_GUARD_MS = 2_800

export function normalizeForSpeechEcho(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9à-ž\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function compactSpeechEcho(text: string): string {
  return normalizeForSpeechEcho(text).replace(/\s+/g, '')
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  let prev = new Array(b.length + 1).fill(0).map((_, i) => i)
  for (let i = 0; i < a.length; i++) {
    const cur = [i + 1]
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1
      cur[j + 1] = Math.min(cur[j]! + 1, prev[j + 1]! + 1, prev[j]! + cost)
    }
    prev = cur
  }
  return prev[b.length]!
}

function fuzzyCompactSubstringEcho(transcript: string, spokenCompact: string): boolean {
  const ct = compactSpeechEcho(transcript)
  if (ct.length < 2) return true
  if (!spokenCompact) return false
  if (spokenCompact.includes(ct)) return true
  if (ct.length < 4) return spokenCompact.includes(ct)
  const maxDist = Math.max(1, Math.floor(ct.length / 7))
  for (let wlen = Math.max(3, ct.length - 2); wlen <= ct.length + 2 && wlen <= spokenCompact.length; wlen++) {
    for (let i = 0; i <= spokenCompact.length - wlen; i++) {
      const slice = spokenCompact.slice(i, i + wlen)
      if (levenshtein(ct, slice) <= maxDist) return true
    }
  }
  return false
}

function spokenWindowText(spokenText: string, charIndex: number): string {
  const from = Math.max(0, charIndex - 40)
  const to = Math.min(spokenText.length, charIndex + 160)
  return spokenText.slice(from, to)
}

export type SpeechEchoVerdict = 'echo' | 'user' | 'uncertain'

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

export function classifySpeechTranscriptEcho(
  transcript: string,
  spokenText: string,
  charIndex: number,
  opts?: { postTtsTail?: boolean }
): SpeechEchoVerdict {
  const raw = transcript.trim()
  if (raw.length < 2) return 'echo'
  const spoken = spokenText.trim()
  if (!spoken) return 'user'

  const normalizedTranscript = normalizeForSpeechEcho(raw)
  const normalizedSpoken = normalizeForSpeechEcho(spoken)
  const spokenCompact = normalizedSpoken.replace(/\s+/g, '')

  if (normalizedSpoken.includes(normalizedTranscript)) return 'echo'
  if (fuzzyCompactSubstringEcho(raw, spokenCompact)) return 'echo'

  const transcriptNoDigits = normalizedTranscript.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim()
  if (transcriptNoDigits.length >= 4) {
    if (normalizedSpoken.includes(transcriptNoDigits)) return 'echo'
    const tdCompact = transcriptNoDigits.replace(/\s+/g, '')
    if (spokenCompact.includes(tdCompact) || fuzzyCompactSubstringEcho(transcriptNoDigits, spokenCompact)) {
      return 'echo'
    }
  }

  const indexForWindow = opts?.postTtsTail ? spoken.length : charIndex
  const windowNorm = normalizeForSpeechEcho(spokenWindowText(spoken, indexForWindow))
  const windowCompact = windowNorm.replace(/\s+/g, '')
  if (normalizedTranscript.length >= 3 && windowNorm.includes(normalizedTranscript)) return 'echo'
  if (fuzzyCompactSubstringEcho(raw, windowCompact)) return 'echo'

  if (indexForWindow < 32) {
    const head = normalizedSpoken.slice(0, Math.min(normalizedSpoken.length, 140))
    if (head.includes(normalizedTranscript) && normalizedTranscript.length >= 3) return 'echo'
    const headCompact = head.replace(/\s+/g, '')
    if (fuzzyCompactSubstringEcho(raw, headCompact)) return 'echo'
  }

  const tokens = normalizedTranscript.split(' ').filter((w) => w.length >= 2)
  if (tokens.length === 0) return 'echo'
  const spokenWords = new Set(normalizedSpoken.split(' '))
  let matched = 0
  for (const tok of tokens) {
    if (spokenWords.has(tok)) {
      matched += 1
      continue
    }
    for (const sw of spokenWords) {
      if (sw.length >= 4 && levenshtein(tok, sw) <= 1) {
        matched += 1
        break
      }
    }
  }
  const ratio = matched / tokens.length
  if (ratio >= 0.85) return 'echo'
  if (ratio <= 0.45) return 'user'
  return 'uncertain'
}

/** True when transcript likely echoes TTS (uncertain → echo, ne menjen API-ra / buborékba). */
export function speechTranscriptLikelyEcho(transcript: string, spokenText: string, charIndex: number): boolean {
  const verdict = classifySpeechTranscriptEcho(transcript, spokenText, charIndex)
  return verdict !== 'user'
}

export function speechTranscriptLikelyEchoAfterTts(transcript: string, spokenText: string): boolean {
  return classifySpeechTranscriptEcho(transcript, spokenText, spokenText.length, { postTtsTail: true }) !== 'user'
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