'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '@/i18n/locales'
import {
  getSpeechRecognitionCtor,
  isBrowserVoiceConversationSupported,
  classifySpeechTranscriptEcho,
  latestSpeechRecognitionInterim,
  mergeSpeechRecognitionFinalTranscript,
  POST_TTS_ECHO_GUARD_MS,
  speakChatTextWithProgress,
  speechTranscriptLikelyEchoAfterTts,
  stopAllSpeechSynthesis,
} from '@/lib/chat-speech'
import { shouldRunVoiceSilenceTimeout } from '@/lib/chat-voice-session'

const SPEECH_LANG: Record<Locale, string> = {
  hu: 'hu-HU',
  en: 'en-US',
  de: 'de-DE',
  ro: 'ro-RO',
}

/** Ha capturing fázisban nem érkezik végleges átirat, nem maradunk beragadva. */
const CAPTURE_WATCHDOG_MS = 12_000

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

type BargeState = {
  submitted: boolean
  capturing: boolean
  spokenText: string
  charIndex: number
  utteranceFromIndex: number | null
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
  const [phase, setPhaseState] = useState<VoiceConversationPhase>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const activeRef = useRef(active)
  const busyRef = useRef(busy)
  const phaseRef = useRef<VoiceConversationPhase>('idle')
  const sessionRef = useRef(0)
  const resumeTimerRef = useRef<number | null>(null)
  const maxDurationTimerRef = useRef<number | null>(null)
  const silenceTimerRef = useRef<number | null>(null)
  const captureWatchdogRef = useRef<number | null>(null)
  const bargeStateRef = useRef<BargeState>({
    submitted: false,
    capturing: false,
    spokenText: '',
    charIndex: 0,
    utteranceFromIndex: null,
  })
  const lastBargeInterimRef = useRef('')
  const spokenGuardRef = useRef<{ plain: string; endedAt: number | null }>({ plain: '', endedAt: null })
  const onTranscriptRef = useRef(onUserTranscript)
  const onAutoEndRef = useRef(costLimits?.onAutoEnd)
  onTranscriptRef.current = onUserTranscript
  onAutoEndRef.current = costLimits?.onAutoEnd
  activeRef.current = active
  busyRef.current = busy

  const setPhase = useCallback((next: VoiceConversationPhase) => {
    phaseRef.current = next
    setPhaseState(next)
  }, [])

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

  const clearCaptureWatchdog = useCallback(() => {
    if (captureWatchdogRef.current) {
      clearTimeout(captureWatchdogRef.current)
      captureWatchdogRef.current = null
    }
  }, [])

  const detachRecognition = useCallback((rec: SpeechRecognition | null | undefined, abort: boolean) => {
    if (!rec) return
    if (recognitionRef.current === rec) recognitionRef.current = null
    try {
      if (abort) rec.abort()
      else rec.stop()
    } catch {
      /* ignore */
    }
  }, [])

  const stopListening = useCallback(
    (opts?: { abort?: boolean }) => {
      const rec = recognitionRef.current
      recognitionRef.current = null
      detachRecognition(rec, opts?.abort !== false)
    },
    [detachRecognition]
  )

  const shouldRejectUserSpeech = useCallback((trimmed: string): boolean => {
    const guard = spokenGuardRef.current
    const phase = phaseRef.current
    const bargeSpoken = bargeStateRef.current.spokenText.trim()

    if (
      guard.plain &&
      guard.endedAt != null &&
      Date.now() - guard.endedAt < POST_TTS_ECHO_GUARD_MS
    ) {
      if (speechTranscriptLikelyEchoAfterTts(trimmed, guard.plain)) return true
    }

    if (bargeSpoken && (phase === 'speaking' || phase === 'capturing')) {
      if (classifySpeechTranscriptEcho(trimmed, bargeSpoken, bargeStateRef.current.charIndex) !== 'user') {
        return true
      }
    }

    return false
  }, [])

  const commitUserTranscript = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (trimmed.length < 2 || bargeStateRef.current.submitted) return false
      if (shouldRejectUserSpeech(trimmed)) return false
      bargeStateRef.current.submitted = true
      bargeStateRef.current.capturing = false
      clearCaptureWatchdog()
      stopAllSpeechSynthesis()
      stopListening({ abort: true })
      setPhase('thinking')
      void Promise.resolve(onTranscriptRef.current(trimmed))
      return true
    },
    [clearCaptureWatchdog, setPhase, shouldRejectUserSpeech, stopListening]
  )

  const recoverCapturingOrRepeat = useCallback(() => {
    if (bargeStateRef.current.submitted || !activeRef.current) return
    if (phaseRef.current !== 'capturing') return
    clearCaptureWatchdog()
    const interim = lastBargeInterimRef.current.trim()
    const { spokenText, charIndex } = bargeStateRef.current
    if (
      interim.length >= 3 &&
      classifySpeechTranscriptEcho(interim, spokenText, charIndex) === 'user'
    ) {
      if (commitUserTranscript(interim)) return
    }
    stopListening({ abort: true })
    bargeStateRef.current.capturing = false
    setErrorKey('ai.voiceConversationRepeat')
    setPhase('listening')
    window.setTimeout(() => {
      if (!activeRef.current || busyRef.current) return
      startListeningRef.current?.()
    }, 350)
  }, [clearCaptureWatchdog, commitUserTranscript, setPhase, stopListening])

  const startListeningRef = useRef<(() => void) | null>(null)

  const armCaptureWatchdog = useCallback(() => {
    clearCaptureWatchdog()
    const session = sessionRef.current
    captureWatchdogRef.current = window.setTimeout(() => {
      if (sessionRef.current !== session || !activeRef.current) return
      recoverCapturingOrRepeat()
    }, CAPTURE_WATCHDOG_MS) as unknown as number
  }, [clearCaptureWatchdog, recoverCapturingOrRepeat])

  const startListening = useCallback(() => {
    if (!activeRef.current) return
    if (busyRef.current) return
    const session = sessionRef.current
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      onUnsupported()
      return
    }
    stopListening({ abort: true })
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
      if (shouldRejectUserSpeech(text)) {
        stopListening({ abort: true })
        setPhase('listening')
        window.setTimeout(() => {
          if (sessionRef.current === session && activeRef.current && !busyRef.current) startListening()
        }, 400)
        return
      }
      commitUserTranscript(text)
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
  }, [commitUserTranscript, locale, onMicDenied, onUnsupported, setPhase, shouldRejectUserSpeech, stopListening])

  startListeningRef.current = startListening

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

  const stopBargeInListen = useCallback(
    (opts?: { force?: boolean }) => {
      if (!opts?.force && bargeStateRef.current.capturing && !bargeStateRef.current.submitted) {
        return
      }
      clearCaptureWatchdog()
      stopListening({ abort: true })
    },
    [clearCaptureWatchdog, stopListening]
  )

  const startBargeInListen = useCallback(
    (spokenText: string, charIndexRef: { current: number }) => {
      const session = sessionRef.current
      const Ctor = getSpeechRecognitionCtor()
      if (!Ctor) return

      lastBargeInterimRef.current = ''
      bargeStateRef.current = {
        submitted: false,
        capturing: false,
        spokenText,
        charIndex: 0,
        utteranceFromIndex: null,
      }

      const recognition = new Ctor()
      recognition.lang = SPEECH_LANG[locale] ?? 'hu-HU'
      recognition.continuous = true
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      recognition.onresult = (event) => {
        if (sessionRef.current !== session || !activeRef.current || bargeStateRef.current.submitted) return
        bargeStateRef.current.charIndex = charIndexRef.current

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const row = event.results[i]
          if (!row) continue
          const chunk = row[0]?.transcript?.trim() ?? ''
          if (!chunk || chunk.length < 2) continue
          if (classifySpeechTranscriptEcho(chunk, spokenText, charIndexRef.current) !== 'user') continue

          if (bargeStateRef.current.utteranceFromIndex === null) {
            bargeStateRef.current.utteranceFromIndex = i
          }
          const from = bargeStateRef.current.utteranceFromIndex ?? i

          if (!row.isFinal) {
            stopAllSpeechSynthesis()
            bargeStateRef.current.capturing = true
            lastBargeInterimRef.current = latestSpeechRecognitionInterim(event.results, from)
            setPhase('capturing')
            armCaptureWatchdog()
            continue
          }

          const full = mergeSpeechRecognitionFinalTranscript(event.results, from)
          if (full.length < 2) continue
          commitUserTranscript(full)
          return
        }
      }

      recognition.onerror = (event) => {
        if (event.error === 'aborted') return
        if (event.error === 'no-speech') return
        if (bargeStateRef.current.submitted) return
        if (bargeStateRef.current.capturing) {
          recoverCapturingOrRepeat()
        }
      }

      recognition.onend = () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null
        if (sessionRef.current !== session || !activeRef.current) return
        if (bargeStateRef.current.submitted) return
        if (bargeStateRef.current.capturing) {
          recoverCapturingOrRepeat()
        }
      }

      stopListening({ abort: true })
      recognitionRef.current = recognition
      try {
        recognition.start()
      } catch {
        recognitionRef.current = null
      }
    },
    [
      armCaptureWatchdog,
      locale,
      recoverCapturingOrRepeat,
      setPhase,
      stopListening,
      commitUserTranscript,
    ]
  )

  const speak = useCallback(
    async (text: string, useHuVoice = false) => {
      const session = sessionRef.current
      if (!activeRef.current) return

      clearResumeTimer()
      clearCaptureWatchdog()
      bargeStateRef.current.submitted = false
      bargeStateRef.current.capturing = false
      stopListening({ abort: true })
      stopAllSpeechSynthesis()
      setPhase('speaking')
      spokenGuardRef.current = { plain: text, endedAt: null }

      const speechLocale = (useHuVoice ? 'hu' : locale) as Locale
      const charIndexRef = { current: 0 }
      startBargeInListen(text, charIndexRef)

      const result = await speakChatTextWithProgress(text, speechLocale, (idx) => {
        charIndexRef.current = idx
        bargeStateRef.current.charIndex = idx
      })

      spokenGuardRef.current = { plain: text, endedAt: Date.now() }

      if (sessionRef.current !== session || !activeRef.current) {
        setPhase('idle')
        return
      }

      if (bargeStateRef.current.submitted) {
        return
      }

      if (result.cancelled) {
        if (bargeStateRef.current.capturing || phaseRef.current === 'capturing') {
          return
        }
        stopBargeInListen({ force: true })
        resumeListeningWhenReady()
        return
      }

      stopBargeInListen({ force: true })
      resumeListeningWhenReady()
    },
    [
      clearCaptureWatchdog,
      clearResumeTimer,
      locale,
      resumeListeningWhenReady,
      setPhase,
      startBargeInListen,
      stopBargeInListen,
      stopListening,
    ]
  )

  const interruptAndListen = useCallback(() => {
    if (!activeRef.current) return
    clearResumeTimer()
    clearCaptureWatchdog()
    bargeStateRef.current.capturing = false
    bargeStateRef.current.spokenText = ''
    spokenGuardRef.current = { plain: '', endedAt: null }
    stopAllSpeechSynthesis()
    stopListening({ abort: true })
    setPhase('listening')
    window.setTimeout(() => startListening(), 80)
  }, [clearCaptureWatchdog, clearResumeTimer, setPhase, startListening, stopListening])

  const recoverListening = useCallback(() => {
    if (!activeRef.current) return
    clearCaptureWatchdog()
    bargeStateRef.current.capturing = false
    setPhase('listening')
    resumeListeningWhenReady()
  }, [clearCaptureWatchdog, resumeListeningWhenReady, setPhase])

  const armSilenceTimer = useCallback(() => {
    clearSilenceTimer()
    if (!activeRef.current || !costLimits) return
    if (!shouldRunVoiceSilenceTimeout(phaseRef.current)) return
    const session = sessionRef.current
    const silenceMs = costLimits.silenceMs
    silenceTimerRef.current = window.setTimeout(() => {
      if (sessionRef.current !== session || !activeRef.current) return
      onAutoEndRef.current?.('silence')
    }, silenceMs) as unknown as number
  }, [clearSilenceTimer, costLimits])

  const endSession = useCallback(() => {
    sessionRef.current += 1
    clearResumeTimer()
    clearCaptureWatchdog()
    clearMaxDurationTimer()
    clearSilenceTimer()
    stopListening({ abort: true })
    stopAllSpeechSynthesis()
    bargeStateRef.current.submitted = false
    bargeStateRef.current.capturing = false
    bargeStateRef.current.spokenText = ''
    spokenGuardRef.current = { plain: '', endedAt: null }
    setPhase('idle')
    setErrorKey(null)
  }, [clearCaptureWatchdog, clearMaxDurationTimer, clearResumeTimer, clearSilenceTimer, setPhase, stopListening])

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
      clearCaptureWatchdog()
      clearMaxDurationTimer()
      clearSilenceTimer()
    }
  }, [clearCaptureWatchdog, clearMaxDurationTimer, clearResumeTimer, clearSilenceTimer])

  return {
    phase,
    errorKey,
    speak,
    interruptAndListen,
    recoverListening,
    endSession,
    supported: isBrowserVoiceConversationSupported(),
  }
}