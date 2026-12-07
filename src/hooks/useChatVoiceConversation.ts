'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '@/i18n/locales'
import {
  getSpeechRecognitionCtor,
  isBrowserVoiceConversationSupported,
  speakChatTextWithProgress,
  speechTranscriptLikelyEcho,
  stopAllSpeechSynthesis,
} from '@/lib/chat-speech'
import { shouldRunVoiceSilenceTimeout } from '@/lib/chat-voice-session'

const SPEECH_LANG: Record<Locale, string> = {
  hu: 'hu-HU',
  en: 'en-US',
  de: 'de-DE',
  ro: 'ro-RO',
}

export type VoiceConversationPhase = 'idle' | 'speaking' | 'listening' | 'capturing' | 'thinking'

export type VoiceAutoEndReason = 'max_duration' | 'silence'

type Options = {
  locale: Locale
  active: boolean
  busy: boolean
  onUserTranscript: (text: string) => void | Promise<void>
  onUnsupported: () => void
  onMicDenied: () => void
  costLimits?: {
    maxDurationMs: number
    silenceMs: number
    onAutoEnd: (reason: VoiceAutoEndReason) => void
  }
}

export function useChatVoiceConversation({
  locale,
  active,
  busy,
  onUserTranscript,
  onUnsupported,
  onMicDenied,
  costLimits,
}: Options) {
  const [phase, setPhase] = useState<VoiceConversationPhase>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const activeRef = useRef(active)
  const busyRef = useRef(busy)
  const sessionRef = useRef(0)
  const resumeTimerRef = useRef<number | null>(null)
  const maxDurationTimerRef = useRef<number | null>(null)
  const silenceTimerRef = useRef<number | null>(null)
  const onTranscriptRef = useRef(onUserTranscript)
  const onAutoEndRef = useRef(costLimits?.onAutoEnd)
  onTranscriptRef.current = onUserTranscript
  onAutoEndRef.current = costLimits?.onAutoEnd
  activeRef.current = active
  busyRef.current = busy

  const clearMaxDurationTimer = useCallback(() => {
    if (maxDurationTimerRef.current) {
      clearTimeout(maxDurationTimerRef.current)
      maxDurationTimerRef.current = null
    }
  }, [])

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
  }, [])

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = null
    }
  }, [])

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
    if (!activeRef.current) return
    if (busyRef.current) return
    const session = sessionRef.current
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
      if (sessionRef.current !== session || !activeRef.current) return
      const last = event.results[event.results.length - 1]
      const text = last?.[0]?.transcript?.trim() ?? ''
      if (!text || !last?.isFinal) return
      stopListening()
      setPhase('thinking')
      void Promise.resolve(onTranscriptRef.current(text))
    }

    recognition.onerror = (event) => {
      if (sessionRef.current !== session || !activeRef.current) return
      const code = event.error
      if (code === 'aborted') return
      if (code === 'no-speech') {
        setPhase('listening')
        window.setTimeout(() => {
          if (sessionRef.current === session && activeRef.current && !busyRef.current) startListening()
        }, 400)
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
  }, [locale, onMicDenied, onUnsupported, stopListening])

  const resumeListeningWhenReady = useCallback(() => {
    clearResumeTimer()
    const session = sessionRef.current
    const attempt = () => {
      if (sessionRef.current !== session || !activeRef.current) return
      if (busyRef.current) {
        resumeTimerRef.current = window.setTimeout(attempt, 40) as unknown as number
        return
      }
      startListening()
    }
    attempt()
  }, [clearResumeTimer, startListening])

  const stopBargeInListen = useCallback(() => {
    stopListening()
  }, [stopListening])

  const startBargeInListen = useCallback(
    (spokenText: string, charIndexRef: { current: number }) => {
      const session = sessionRef.current
      const Ctor = getSpeechRecognitionCtor()
      if (!Ctor) return

      const recognition = new Ctor()
      recognition.lang = SPEECH_LANG[locale] ?? 'hu-HU'
      recognition.continuous = true
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      let bargeSubmitted = false

      recognition.onresult = (event) => {
        if (sessionRef.current !== session || !activeRef.current || bargeSubmitted) return
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const row = event.results[i]
          if (!row) continue
          const text = row[0]?.transcript?.trim() ?? ''
          if (!text || text.length < 2) continue
          if (speechTranscriptLikelyEcho(text, spokenText, charIndexRef.current)) continue

          if (!row.isFinal) {
            stopAllSpeechSynthesis()
            setPhase('capturing')
            continue
          }

          bargeSubmitted = true
          stopAllSpeechSynthesis()
          stopListening()
          setPhase('thinking')
          void Promise.resolve(onTranscriptRef.current(text))
          return
        }
      }

      recognition.onerror = (event) => {
        if (event.error === 'aborted') return
        if (event.error === 'no-speech') return
      }

      recognition.onend = () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null
      }

      stopListening()
      recognitionRef.current = recognition
      try {
        recognition.start()
      } catch {
        recognitionRef.current = null
      }
    },
    [locale, stopListening]
  )

  const speak = useCallback(
    async (text: string, useHuVoice = false) => {
      const session = sessionRef.current
      if (!activeRef.current) return

      clearResumeTimer()
      stopListening()
      stopAllSpeechSynthesis()
      setPhase('speaking')

      const speechLocale = (useHuVoice ? 'hu' : locale) as Locale
      const charIndexRef = { current: 0 }
      startBargeInListen(text, charIndexRef)

      const result = await speakChatTextWithProgress(text, speechLocale, (idx) => {
        charIndexRef.current = idx
      })

      stopBargeInListen()

      if (sessionRef.current !== session || !activeRef.current) {
        setPhase('idle')
        return
      }
      if (result.cancelled) return

      resumeListeningWhenReady()
    },
    [clearResumeTimer, locale, resumeListeningWhenReady, startBargeInListen, stopBargeInListen, stopListening]
  )

  const interruptAndListen = useCallback(() => {
    if (!activeRef.current) return
    clearResumeTimer()
    stopAllSpeechSynthesis()
    stopListening()
    setPhase('listening')
    window.setTimeout(() => startListening(), 80)
  }, [clearResumeTimer, startListening, stopListening])

  const armSilenceTimer = useCallback(() => {
    clearSilenceTimer()
    if (!activeRef.current || !costLimits) return
    if (!shouldRunVoiceSilenceTimeout(phase)) return
    const session = sessionRef.current
    const silenceMs = costLimits.silenceMs
    silenceTimerRef.current = window.setTimeout(() => {
      if (sessionRef.current !== session || !activeRef.current) return
      onAutoEndRef.current?.('silence')
    }, silenceMs) as unknown as number
  }, [clearSilenceTimer, costLimits, phase])

  const endSession = useCallback(() => {
    sessionRef.current += 1
    clearResumeTimer()
    clearMaxDurationTimer()
    clearSilenceTimer()
    stopListening()
    stopAllSpeechSynthesis()
    setPhase('idle')
    setErrorKey(null)
  }, [clearMaxDurationTimer, clearResumeTimer, clearSilenceTimer, stopListening])

  useEffect(() => {
    if (!active) endSession()
  }, [active, endSession])

  useEffect(() => {
    if (!active || !costLimits) {
      clearMaxDurationTimer()
      clearSilenceTimer()
      return
    }
    const session = sessionRef.current
    clearMaxDurationTimer()
    maxDurationTimerRef.current = window.setTimeout(() => {
      if (sessionRef.current !== session || !activeRef.current) return
      onAutoEndRef.current?.('max_duration')
    }, costLimits.maxDurationMs) as unknown as number
    return () => clearMaxDurationTimer()
  }, [active, costLimits, clearMaxDurationTimer, clearSilenceTimer])

  useEffect(() => {
    if (!active || !costLimits) {
      clearSilenceTimer()
      return
    }
    if (shouldRunVoiceSilenceTimeout(phase)) armSilenceTimer()
    else clearSilenceTimer()
  }, [active, armSilenceTimer, clearSilenceTimer, costLimits, phase])

  useEffect(() => {
    return () => {
      clearResumeTimer()
      clearMaxDurationTimer()
      clearSilenceTimer()
    }
  }, [clearMaxDurationTimer, clearResumeTimer, clearSilenceTimer])

  return {
    phase,
    errorKey,
    speak,
    interruptAndListen,
    endSession,
    supported: isBrowserVoiceConversationSupported(),
  }
}