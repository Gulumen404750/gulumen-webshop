'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '@/i18n/locales'
import {
  getSpeechRecognitionCtor,
  isBrowserVoiceConversationSupported,
  speakChatText,
  stopAllSpeechSynthesis,
} from '@/lib/chat-speech'

const SPEECH_LANG: Record<Locale, string> = {
  hu: 'hu-HU',
  en: 'en-US',
  de: 'de-DE',
  ro: 'ro-RO',
}

export type VoiceConversationPhase = 'idle' | 'speaking' | 'listening' | 'thinking'

type Options = {
  locale: Locale
  active: boolean
  busy: boolean
  onUserTranscript: (text: string) => void | Promise<void>
  onUnsupported: () => void
  onMicDenied: () => void
}

export function useChatVoiceConversation({
  locale,
  active,
  busy,
  onUserTranscript,
  onUnsupported,
  onMicDenied,
}: Options) {
  const [phase, setPhase] = useState<VoiceConversationPhase>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const activeRef = useRef(active)
  const busyRef = useRef(busy)
  activeRef.current = active
  busyRef.current = busy

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current
    recognitionRef.current = null
    try {
      rec?.abort()
    } catch {
      /* ignore */
    }
  }, [])

  const startListening = useCallback(() => {
    if (!activeRef.current || busyRef.current) return
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      onUnsupported()
      return
    }
    stopListening()
    const recognition = new Ctor()
    recognition.lang = SPEECH_LANG[locale] ?? 'hu-HU'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1]
      const text = last?.[0]?.transcript?.trim() ?? ''
      if (!text || !last?.isFinal) return
      stopListening()
      setPhase('thinking')
      void Promise.resolve(onUserTranscript(text))
    }

    recognition.onerror = (event) => {
      const code = event.error
      if (code === 'aborted' || code === 'no-speech') {
        if (activeRef.current && !busyRef.current) {
          setPhase('listening')
          window.setTimeout(() => startListening(), 400)
        }
        return
      }
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        setErrorKey('ai.voiceConversationDenied')
        onMicDenied()
        return
      }
      setErrorKey('ai.voiceConversationError')
    }

    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setPhase('listening')
      setErrorKey(null)
    } catch {
      setErrorKey('ai.voiceConversationError')
    }
  }, [locale, onMicDenied, onUnsupported, onUserTranscript, stopListening])

  const speak = useCallback(
    async (text: string, useHuVoice = false) => {
      stopListening()
      stopAllSpeechSynthesis()
      setPhase('speaking')
      const speechLocale = useHuVoice ? 'hu' : locale
      await speakChatText(text, speechLocale as Locale)
      if (!activeRef.current) {
        setPhase('idle')
        return
      }
      if (!busyRef.current) startListening()
    },
    [locale, startListening, stopListening]
  )

  const endSession = useCallback(() => {
    stopListening()
    stopAllSpeechSynthesis()
    setPhase('idle')
    setErrorKey(null)
  }, [stopListening])

  useEffect(() => {
    if (!active) endSession()
  }, [active, endSession])

  return {
    phase,
    errorKey,
    speak,
    endSession,
    supported: isBrowserVoiceConversationSupported(),
  }
}