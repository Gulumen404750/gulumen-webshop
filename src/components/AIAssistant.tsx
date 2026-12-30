'use client'

import { useState, useRef, useEffect, useCallback, useMemo, type MouseEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { getResponse, neutralChatFallback, neutralChatGreeting } from '@/lib/ai-assistant'
import { extractProductSlugFromPathname } from '@/lib/chat-product-context'
import {
  MOBILE_FAB_Z,
  mobileAiFabMaxWidth,
  mobileFabBottom,
  mobileFabRight,
  mobileFabCircleClass,
} from '@/lib/mobile-fab-layout'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { useLocale } from '@/context/LocaleContext'
import { StorefrontPrice } from '@/components/StorefrontPrice'
import { useProducts } from '@/context/ProductsContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { getProductById as getProductByIdFromData, getProductName, type Product } from '@/lib/data'
import { useSaleActive } from '@/hooks/useSaleActive'
import type { Locale } from '@/i18n/locales'
import { parseChatTextParts } from '@/lib/chat-message-format'
import { ChatAvatar } from '@/components/ChatAvatar'
import { useAuth } from '@/context/AuthContext'
import {
  GUEST_AVATAR_SRC,
  GULUMEN_CHAT_LOGO_FALLBACK_SRC,
  GULUMEN_CHAT_LOGO_SRC,
  PROFILE_AVATAR_CHANGED_EVENT,
} from '@/lib/profile-avatars'
import { chatTextToSpeechPlain, voiceGreetingForLocale } from '@/lib/chat-speech'
import {
  useChatVoiceConversation,
  type VoiceAutoEndReason,
} from '@/hooks/useChatVoiceConversation'

type ChatProductSnippet = {
  id: string
  slug: string
  name: string
  priceHuf: number
  discountPriceHuf?: number | null
  image?: string
  category?: string
}

type Message = {
  role: 'user' | 'assistant'
  text: string
  escalate?: boolean
  productIds?: string[]
  products?: ChatProductSnippet[]
  matchKind?: string
  missingExactMatch?: boolean
}

function parseProductIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const ids = value.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 3)
  return ids.length > 0 ? ids : undefined
}

function parseProductSnippets(value: unknown): ChatProductSnippet[] | undefined {
  if (!Array.isArray(value)) return undefined
  const products = value
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
    .map((p) => ({
      id: typeof p.id === 'string' ? p.id : '',
      slug: typeof p.slug === 'string' ? p.slug : '',
      name: typeof p.name === 'string' ? p.name : '',
      priceHuf: typeof p.priceHuf === 'number' ? p.priceHuf : 0,
      discountPriceHuf: typeof p.discountPriceHuf === 'number' ? p.discountPriceHuf : null,
      image: typeof p.image === 'string' ? p.image : '',
      category: typeof p.category === 'string' ? p.category : '',
    }))
    .filter((p) => p.id && p.slug && p.name)
    .slice(0, 3)
  return products.length > 0 ? products : undefined
}

const SPEECH_LANG: Record<Locale, string> = {
  hu: 'hu-HU',
  en: 'en-US',
  de: 'de-DE',
  ro: 'ro-RO',
}

function getSpeechRecognitionCtor(): SpeechRecognitionStatic | null {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

function createSpeechRecognition(): SpeechRecognition | null {
  const Ctor = getSpeechRecognitionCtor()
  return Ctor ? new Ctor() : null
}

function voiceErrorKey(code: string): string | null {
  if (code === 'aborted' || code === 'no-speech') return null
  if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
    return 'ai.voiceDenied'
  }
  return 'ai.voiceError'
}

export function AIAssistant() {
  const { t, locale } = useLocale()
  const { isLoggedIn, authChecked } = useAuth()
  const pathname = usePathname()
  const productSlug = useMemo(() => extractProductSlugFromPathname(pathname), [pathname])
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const [voiceConversationActive, setVoiceConversationActive] = useState(false)
  const voiceConversationActiveRef = useRef(false)
  voiceConversationActiveRef.current = voiceConversationActive
  const [voiceCostLimits, setVoiceCostLimits] = useState<{
    maxDurationMs: number
    silenceMs: number
  } | null>(null)
  const [voiceEndNotice, setVoiceEndNotice] = useState<VoiceAutoEndReason | null>(null)
  const voiceSessionTokenRef = useRef<string | null>(null)
  const voiceFetchAbortRef = useRef<AbortController | null>(null)
  const endVoiceConversationRef = useRef<(opts?: { skipNotice?: boolean }) => void>(() => {})
  const speakAfterReplyRef = useRef<(text: string, useHu?: boolean) => Promise<void>>(async () => {})
  const voiceGreetedSessionRef = useRef(false)
  const loadingRef = useRef(loading)
  loadingRef.current = loading
  const lastVoiceUtteranceRef = useRef('')
  const recoverVoiceListeningRef = useRef<() => void>(() => {})
  const bottomRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const localeRef = useRef(locale)
  const chatGenerationRef = useRef(0)
  const [userAvatarUrl, setUserAvatarUrl] = useState(GUEST_AVATAR_SRC)

  useEffect(() => {
    setVoiceSupported(getSpeechRecognitionCtor() !== null)
  }, [])

  useEffect(() => {
    if (localeRef.current === locale) return
    localeRef.current = locale
    chatGenerationRef.current += 1
    recognitionRef.current?.abort()
    recognitionRef.current = null
    setListening(false)
    setVoiceError(null)
    setMessages([])
    setInput('')
    setLoading(false)
    setVoiceConversationActive(false)
  }, [locale])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (!authChecked || !isLoggedIn) {
      setUserAvatarUrl(GUEST_AVATAR_SRC)
      return
    }
    let cancelled = false
    fetch('/api/me/profile', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return
        const url = typeof data?.user?.avatarUrl === 'string' ? data.user.avatarUrl : ''
        setUserAvatarUrl(url || GUEST_AVATAR_SRC)
      })
      .catch(() => {
        if (!cancelled) setUserAvatarUrl(GUEST_AVATAR_SRC)
      })
    return () => {
      cancelled = true
    }
  }, [authChecked, isLoggedIn, open])

  useEffect(() => {
    const onAvatarChanged = (event: Event) => {
      const url = (event as CustomEvent<{ avatarUrl?: string }>).detail?.avatarUrl
      if (typeof url === 'string' && url) setUserAvatarUrl(url)
    }
    window.addEventListener(PROFILE_AVATAR_CHANGED_EVENT, onAvatarChanged)
    return () => window.removeEventListener(PROFILE_AVATAR_CHANGED_EVENT, onAvatarChanged)
  }, [])

  const revokeVoiceSessionToken = useCallback(async () => {
    const token = voiceSessionTokenRef.current
    voiceSessionTokenRef.current = null
    if (!token) return
    try {
      await fetch('/api/chat/voice-session', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
    } catch {
      /* ignore */
    }
  }, [])

  const fetchChatReply = useCallback(
    async (
      trimmed: string,
      previousMessages: { role: string; text: string }[],
      opts?: { forVoice?: boolean }
    ) => {
      const timezone =
        typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
      const voiceSessionToken =
        opts?.forVoice && voiceSessionTokenRef.current ? voiceSessionTokenRef.current : undefined
      const priorProductIds = (() => {
        for (let i = messagesRef.current.length - 1; i >= 0; i--) {
          const row = messagesRef.current[i]
          // Only the most recent assistant turn can carry actionable cards.
          // An intervening normal conversation turn must not revive old cards.
          if (row.role === 'assistant') return row.productIds?.length ? row.productIds : undefined
        }
        return undefined
      })()

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: opts?.forVoice ? voiceFetchAbortRef.current?.signal : undefined,
        body: JSON.stringify({
          message: trimmed,
          locale,
          timezone,
          messages: previousMessages,
          ...(productSlug ? { productSlug } : {}),
          ...(voiceSessionToken ? { voiceSessionToken } : {}),
          ...(priorProductIds?.length ? { priorProductIds } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 403 && data?.voiceSessionEnd) {
        const err = new Error('voice_session_ended') as Error & { reason?: string }
        err.reason = typeof data.reason === 'string' ? data.reason : 'expired'
        throw err
      }
      if (res.ok && typeof data?.text === 'string') {
        const productIds = parseProductIds(data.productIds)
        const products = parseProductSnippets(data.products)
        return {
          role: 'assistant' as const,
          text: data.text,
          escalate: !!data.escalate,
          matchKind: typeof data.matchKind === 'string' ? data.matchKind : undefined,
          missingExactMatch: data.missingExactMatch === true,
          ...(productIds ? { productIds } : {}),
          ...(products ? { products } : {}),
        }
      }
      const { textKey, escalate } = getResponse(trimmed)
      const fallbackText = neutralChatFallback(trimmed, locale, textKey, false) ?? t(textKey)
      const errorNote = !res.ok && data?.error ? ` (${t('ai.serviceError')})` : ''
      return { role: 'assistant' as const, text: fallbackText + errorNote, escalate }
    },
    [locale, productSlug, t]
  )

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return
      const generation = chatGenerationRef.current
      setInput('')
      setMessages((m) => [...m, { role: 'user', text: trimmed }])
      setLoading(true)
      const previousMessages = messagesRef.current.map((m) => ({ role: m.role, text: m.text }))
      try {
        if (chatGenerationRef.current !== generation) return
        const reply = await fetchChatReply(trimmed, previousMessages)
        if (chatGenerationRef.current !== generation) return
        setMessages((m) => [...m, reply])
      } catch {
        if (chatGenerationRef.current !== generation) return
        const { textKey, escalate } = getResponse(trimmed)
        setMessages((m) => [...m, { role: 'assistant', text: neutralChatFallback(trimmed, locale, textKey, false) ?? t(textKey), escalate }])
      } finally {
        if (chatGenerationRef.current === generation) setLoading(false)
      }
    },
    [fetchChatReply, loading, locale, t]
  )

  const onVoiceAutoEnd = useCallback((reason: VoiceAutoEndReason) => {
    setVoiceEndNotice(reason)
    endVoiceConversationRef.current({ skipNotice: true })
  }, [])

  const handleVoiceTranscript = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || trimmed.length < 2) {
        recoverVoiceListeningRef.current()
        return
      }
      if (!voiceConversationActiveRef.current || !voiceSessionTokenRef.current) {
        recoverVoiceListeningRef.current()
        return
      }
      if (trimmed === lastVoiceUtteranceRef.current) {
        recoverVoiceListeningRef.current()
        return
      }
      lastVoiceUtteranceRef.current = trimmed
      const generation = chatGenerationRef.current
      voiceFetchAbortRef.current?.abort()
      voiceFetchAbortRef.current = new AbortController()
      setMessages((m) => [...m, { role: 'user', text: trimmed }])
      setLoading(true)
      const previousMessages = messagesRef.current.map((m) => ({ role: m.role, text: m.text }))
      try {
        const reply = await fetchChatReply(trimmed, previousMessages, { forVoice: true })
        if (chatGenerationRef.current !== generation || !voiceConversationActiveRef.current) return
        setMessages((m) => [...m, reply])
        if (chatGenerationRef.current === generation) setLoading(false)
        const spoken = chatTextToSpeechPlain(reply.text)
        if (!spoken || !voiceConversationActiveRef.current) return
        await speakAfterReplyRef.current(spoken)
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
        if (e instanceof Error && e.message === 'voice_session_ended') {
          setVoiceEndNotice('max_duration')
          endVoiceConversationRef.current({ skipNotice: true })
          return
        }
        if (chatGenerationRef.current !== generation || !voiceConversationActiveRef.current) return
        const { textKey, escalate } = getResponse(trimmed)
        const fallback = neutralChatFallback(trimmed, locale, textKey, false) ?? t(textKey)
        setMessages((m) => [...m, { role: 'assistant', text: fallback, escalate }])
        if (chatGenerationRef.current === generation) setLoading(false)
        if (!voiceConversationActiveRef.current) return
        await speakAfterReplyRef.current(chatTextToSpeechPlain(fallback))
      } finally {
        if (chatGenerationRef.current === generation) setLoading(false)
        if (voiceFetchAbortRef.current?.signal.aborted) {
          voiceFetchAbortRef.current = null
        }
      }
    },
    [fetchChatReply, locale, t]
  )

  const voiceConversation = useChatVoiceConversation({
    locale,
    active: voiceConversationActive,
    busy: loading,
    onUserTranscript: handleVoiceTranscript,
    onUnsupported: () => {
      setVoiceError('ai.voiceConversationFallback')
      setVoiceConversationActive(false)
    },
    onMicDenied: () => {
      setVoiceError('ai.voiceConversationDenied')
      setVoiceConversationActive(false)
    },
    costLimits:
      voiceConversationActive && voiceCostLimits
        ? { ...voiceCostLimits, onAutoEnd: onVoiceAutoEnd }
        : undefined,
  })

  speakAfterReplyRef.current = voiceConversation.speak
  recoverVoiceListeningRef.current = voiceConversation.recoverListening

  const endVoiceConversation = useCallback(
    (opts?: { skipNotice?: boolean }) => {
      chatGenerationRef.current += 1
      voiceGreetedSessionRef.current = false
      lastVoiceUtteranceRef.current = ''
      voiceFetchAbortRef.current?.abort()
      voiceFetchAbortRef.current = null
      setLoading(false)
      setVoiceConversationActive(false)
      setVoiceCostLimits(null)
      void revokeVoiceSessionToken()
      voiceConversation.endSession()
      if (!opts?.skipNotice) setVoiceEndNotice(null)
    },
    [revokeVoiceSessionToken, voiceConversation]
  )

  useEffect(() => {
    endVoiceConversationRef.current = endVoiceConversation
  }, [endVoiceConversation])

  const startVoiceConversation = useCallback(async () => {
    if (!voiceConversation.supported) {
      setVoiceError('ai.voiceConversationFallback')
      return
    }
    setVoiceError(null)
    setVoiceEndNotice(null)
    voiceGreetedSessionRef.current = false
    lastVoiceUtteranceRef.current = ''
    try {
      const res = await fetch('/api/chat/voice-session', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || typeof data?.token !== 'string') {
        setVoiceError('ai.voiceConversationError')
        return
      }
      voiceSessionTokenRef.current = data.token
      setVoiceCostLimits({
        maxDurationMs: Number(data.maxDurationMs) || 5 * 60_000,
        silenceMs: Number(data.silenceMs) || 45_000,
      })
    } catch {
      setVoiceError('ai.voiceConversationError')
      return
    }
    const greeting = voiceGreetingForLocale(locale)
    setMessages((m) => {
      if (m.some((row) => row.role === 'assistant' && row.text === greeting)) return m
      return [...m, { role: 'assistant', text: greeting }]
    })
    setVoiceConversationActive(true)
  }, [voiceConversation.supported, locale])

  useEffect(() => {
    if (!voiceConversationActive || voiceGreetedSessionRef.current) return
    voiceGreetedSessionRef.current = true
    void voiceConversation.speak(voiceGreetingForLocale(locale), true)
  }, [voiceConversationActive, voiceConversation.speak, locale])

  const send = () => sendMessage(input)

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    setListening(false)
    try {
      recognition?.stop()
    } catch {
      /* already stopped */
    }
  }, [])

  const toggleVoice = useCallback(
    (e?: MouseEvent<HTMLButtonElement>) => {
      e?.preventDefault()
      e?.stopPropagation()
      if (loading) return
      if (listening) {
        stopListening()
        return
      }
      const recognition = createSpeechRecognition()
      if (!recognition) {
        setVoiceSupported(false)
        setVoiceError('ai.voiceUnsupported')
        return
      }

      setVoiceError(null)
      recognition.lang = SPEECH_LANG[locale] ?? 'hu-HU'
      recognition.continuous = false
      recognition.interimResults = true

      recognition.onresult = (event) => {
        let transcript = ''
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript
        }
        const next = transcript.trim()
        if (next) setInput(next)
        if (event.results[event.results.length - 1]?.isFinal && next) {
          stopListening()
        }
      }

      recognition.onerror = (event) => {
        const key = voiceErrorKey(event.error)
        if (key) setVoiceError(key)
        recognitionRef.current = null
        setListening(false)
      }

      recognition.onend = () => {
        setListening(false)
        recognitionRef.current = null
      }

      recognitionRef.current = recognition
      try {
        recognition.start()
        setListening(true)
      } catch {
        recognitionRef.current = null
        setListening(false)
        setVoiceError('ai.voiceError')
      }
    },
    [listening, loading, locale, stopListening]
  )

  useEffect(() => {
    if (!open) {
      chatGenerationRef.current += 1
      voiceGreetedSessionRef.current = false
      voiceFetchAbortRef.current?.abort()
      voiceFetchAbortRef.current = null
      setVoiceConversationActive(false)
      setVoiceCostLimits(null)
      void revokeVoiceSessionToken()
      setLoading(false)
      voiceConversation.endSession()
      stopListening()
    }
  }, [open, revokeVoiceSessionToken, stopListening, voiceConversation])

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort()
    }
  }, [])

  useBodyScrollLock(open)

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed flex items-center justify-center rounded-full shadow-lg bg-accent text-white font-heading font-semibold hover:opacity-90 active:scale-95 transition-all duration-200 ${mobileFabCircleClass} max-md:p-0 md:h-auto md:w-auto md:min-h-0 md:min-w-0 md:gap-2 md:px-4 md:py-3 md:max-w-[16rem]`}
          style={{
            zIndex: MOBILE_FAB_Z,
            right: mobileFabRight,
            bottom: mobileFabBottom,
          }}
          aria-label={t('ai.title')}
        >
          <ChatBubbleIcon className="w-6 h-6 md:w-5 md:h-5 shrink-0" />
          <span className="hidden md:inline text-sm truncate" style={{ maxWidth: mobileAiFabMaxWidth }}>
            {t('ai.cta')}
          </span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:justify-end p-0 sm:p-4 md:p-6"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label={t('buttons.close')}
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full sm:max-w-md h-[min(88vh,32rem)] sm:h-[min(80vh,28rem)] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[var(--border)] bg-white dark:bg-[#0c1222] shadow-xl fab-sheet-enter">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border)]">
              <span className="flex min-w-0 items-center gap-2">
                <ChatAvatar
                  src={GULUMEN_CHAT_LOGO_SRC}
                  fallbackSrc={GULUMEN_CHAT_LOGO_FALLBACK_SRC}
                  alt={t('ai.assistantAvatarAlt')}
                  size={28}
                />
                <span className="font-heading font-semibold text-foreground truncate">{t('ai.title')}</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={startVoiceConversation}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    voiceConversationActive
                      ? 'bg-accent text-white'
                      : 'text-foreground hover:bg-[var(--border)]'
                  }`}
                  aria-label={t('ai.talkToAi')}
                  aria-pressed={voiceConversationActive}
                >
                  <WaveIcon className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t('ai.talkToAi')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-[var(--border)]"
                  aria-label={t('buttons.close')}
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
            {voiceEndNotice && !voiceConversationActive && (
              <div
                className="px-4 py-3 border-b border-amber-500/40 bg-amber-500/10"
                role="status"
              >
                <p className="text-sm font-medium text-foreground">
                  {voiceEndNotice === 'max_duration'
                    ? t('ai.voiceConversationEndedMaxDuration')
                    : t('ai.voiceConversationEndedSilence')}
                </p>
              </div>
            )}
            {voiceConversationActive && (
              <div className="px-4 py-3 border-b border-violet-500/30 bg-violet-500/10 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{t('ai.voiceConversationBadge')}</p>
                    <p className="text-xs text-muted mt-0.5">{t('ai.voiceConversationHint')}</p>
                    <p className="text-xs font-medium text-violet-700 dark:text-violet-300 mt-1" role="status">
                      {voiceConversation.phase === 'listening' && t('ai.voiceConversationListening')}
                      {voiceConversation.phase === 'capturing' && t('ai.voiceConversationCapturing')}
                      {voiceConversation.phase === 'speaking' && t('ai.voiceConversationSpeaking')}
                      {voiceConversation.phase === 'thinking' && t('ai.voiceConversationThinking')}
                    </p>
                  </div>
                  <div className="flex flex-col items-stretch gap-1.5 shrink-0">
                    {(voiceConversation.phase === 'speaking' ||
                      voiceConversation.phase === 'capturing') && (
                      <button
                        type="button"
                        onClick={voiceConversation.interruptAndListen}
                        className="px-2 py-1 text-xs text-muted underline hover:text-foreground text-left"
                      >
                        {t('ai.voiceConversationInterruptFallback')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => endVoiceConversation()}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
                    >
                      {t('ai.voiceConversationEnd')}
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 && !voiceConversationActive && (
                <p className="text-sm text-muted">{neutralChatGreeting(locale)}</p>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex items-end gap-2 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <ChatAvatar
                    src={m.role === 'user' ? userAvatarUrl : GULUMEN_CHAT_LOGO_SRC}
                    fallbackSrc={m.role === 'user' ? GUEST_AVATAR_SRC : GULUMEN_CHAT_LOGO_FALLBACK_SRC}
                    alt={m.role === 'user' ? t('ai.userAvatarAlt') : t('ai.assistantAvatarAlt')}
                    size={28}
                  />
                  <div className={`max-w-[85%] space-y-2 ${m.role === 'user' ? '' : 'min-w-0 flex-1'}`}>
                    <div
                      className={`rounded-2xl px-4 py-2 text-sm ${
                        m.role === 'user'
                          ? 'bg-accent text-white'
                          : 'bg-[var(--border)] text-foreground'
                      } ${m.escalate ? 'ring-2 ring-discount' : ''}`}
                    >
                      <ChatMessageBody text={m.text} />
                      {m.escalate && (
                        <p className="mt-2 text-xs opacity-90">{t('ai.escalateNote')}</p>
                      )}
                    </div>
                    {m.role === 'assistant' && m.productIds && m.productIds.length > 0 && (
                      <ChatProductRecommendations
                        productIds={m.productIds}
                        snippets={m.products}
                        alternatives={m.missingExactMatch === true || m.matchKind === 'alternatives'}
                        onNavigate={() => setOpen(false)}
                      />
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-end gap-2">
                  <ChatAvatar
                    src={GULUMEN_CHAT_LOGO_SRC}
                    fallbackSrc={GULUMEN_CHAT_LOGO_FALLBACK_SRC}
                    alt={t('ai.assistantAvatarAlt')}
                    size={28}
                  />
                  <div className="rounded-2xl px-4 py-2 text-sm bg-[var(--border)] text-muted">
                    …
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
            <form
              className="flex gap-2 p-4 border-t border-[var(--border)]"
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <button
                type="button"
                onClick={toggleVoice}
                disabled={loading || voiceConversationActive}
                className={`shrink-0 p-2.5 rounded-full border font-medium text-sm transition-colors disabled:opacity-60 ${
                  listening
                    ? 'border-red-500 bg-red-500/20 text-red-500 animate-pulse'
                    : 'border-[var(--border)] text-foreground hover:bg-[var(--border)]'
                }`}
                aria-label={listening ? t('ai.voiceStop') : t('ai.voiceStart')}
                title={listening ? t('ai.voiceStop') : t('ai.voiceStart')}
                aria-pressed={listening}
              >
                <MicIcon className="w-5 h-5" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={listening ? t('ai.voiceListening') : t('ai.placeholder')}
                disabled={loading}
                aria-live="polite"
                className="flex-1 min-w-0 px-4 py-2 rounded-xl border border-[var(--border)] bg-background text-foreground placeholder:text-muted text-sm disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="shrink-0 px-4 py-2 rounded-xl bg-accent text-white font-medium text-sm hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {t('ai.send')}
              </button>
            </form>
            {voiceError || voiceConversation.errorKey ? (
              <p className="px-4 pb-3 text-xs text-red-600 dark:text-red-400" role="alert">
                {t(voiceError ?? voiceConversation.errorKey ?? 'ai.voiceConversationError')}
              </p>
            ) : !voiceSupported ? (
              <p className="px-4 pb-3 text-xs text-muted">{t('ai.voiceUnsupported')}</p>
            ) : null}
          </div>
        </div>
      )}
    </>
  )
}

function ChatMessageBody({ text }: { text: string }) {
  const parts = parseChatTextParts(text)
  return (
    <div className="whitespace-pre-wrap break-words leading-relaxed">
      {parts.map((part, idx) => {
        if (part.type === 'break') return <br key={`br-${idx}`} />
        if (part.type === 'bold') {
          return (
            <strong key={`b-${idx}`} className="font-semibold">
              {part.value}
            </strong>
          )
        }
        return <span key={`t-${idx}`}>{part.value}</span>
      })}
    </div>
  )
}

function ChatProductRecommendations({
  productIds,
  snippets,
  alternatives = false,
  onNavigate,
}: {
  productIds: string[]
  snippets?: ChatProductSnippet[]
  alternatives?: boolean
  onNavigate?: () => void
}) {
  const { t } = useLocale()
  const { getProductById: getProductByIdFromContext } = useProducts()
  const getProductById = useCallback(
    (id: string) => getProductByIdFromContext(id) ?? getProductByIdFromData(id),
    [getProductByIdFromContext]
  )
  const snippetById = useMemo(() => {
    const map = new Map<string, ChatProductSnippet>()
    for (const s of snippets ?? []) map.set(s.id, s)
    return map
  }, [snippets])

  const orderedIds = (
    snippets && snippets.length > 0 ? snippets.map((s) => s.id) : productIds
  ).filter((id, idx, arr) => id && arr.indexOf(id) === idx)

  const cards = orderedIds
    .map((id) => {
      const snip = snippetById.get(id)
      const full = getProductById(id)
      if (full) return { kind: 'full' as const, product: full }
      if (snip) return { kind: 'snip' as const, product: snip }
      return null
    })
    .filter((c): c is NonNullable<typeof c> => c != null)
    .slice(0, 3)

  if (cards.length === 0) return null

  return (
    <div className="mt-3 space-y-2">
      {alternatives && (
        <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200 leading-snug">
          {t('ai.alternativesNote')}
        </p>
      )}
      {cards.map((card) =>
        card.kind === 'full' ? (
          <ChatProductCard
            key={card.product.id}
            product={card.product}
            alternative={alternatives}
            onNavigate={onNavigate}
          />
        ) : (
          <ChatProductSnippetCard
            key={card.product.id}
            product={card.product}
            alternative={alternatives}
            onNavigate={onNavigate}
          />
        )
      )}
    </div>
  )
}

function ChatProductCard({
  product,
  alternative = false,
  onNavigate,
}: {
  product: Product
  alternative?: boolean
  onNavigate?: () => void
}) {
  const { locale, t } = useLocale()
  const { addItem } = useCart()
  const { toast } = useToast()
  const saleActive = useSaleActive(product)
  const productName = getProductName(product, locale)
  const priceHuf =
    saleActive && product.discountPriceHuf != null ? product.discountPriceHuf : product.priceHuf
  const hasDiscount = saleActive && product.discountPriceHuf != null
  const productHref = `/termek/${product.slug}`
  const canAdd = product.stock !== 0

  const handleAddToCart = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!canAdd) return
    addItem(product.id, 1, undefined, product)
    toast(t('ai.addedToCart') || t('cart.toastAdded'))
  }

  return (
    <div className="rounded-xl bg-background/70 border border-[var(--border)] overflow-hidden">
      <div className="flex gap-2.5 p-2">
        <Link
          href={productHref}
          onClick={onNavigate}
          className="relative w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-[var(--border)] focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <ChatProductThumb image={product.image} alt={productName} />
        </Link>
        <div className="min-w-0 flex-1">
          {alternative && (
            <span className="mb-0.5 inline-flex rounded-full border border-amber-500/50 bg-amber-500/15 px-1.5 py-px text-[10px] font-semibold text-amber-800 dark:text-amber-200">
              {t('ai.alternativeBadge')}
            </span>
          )}
          <Link
            href={productHref}
            onClick={onNavigate}
            className="text-xs font-medium text-foreground line-clamp-2 leading-snug hover:underline"
          >
            {productName}
          </Link>
          <div className="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
            {hasDiscount && (
              <span className="text-[10px] text-muted line-through">
                <StorefrontPrice huf={product.priceHuf} className="text-[10px] text-muted" showEuroHintOnHu={false} />
              </span>
            )}
            <StorefrontPrice
              huf={priceHuf}
              className={`text-xs font-semibold ${hasDiscount ? 'text-discount' : 'text-foreground'}`}
              showEuroHintOnHu={false}
            />
          </div>
        </div>
      </div>
      <div className="flex gap-1.5 px-2 pb-2">
        <Link
          href={productHref}
          onClick={onNavigate}
          className="flex-1 text-center text-[11px] font-medium px-2 py-1.5 rounded-lg border border-[var(--border)] text-foreground hover:bg-[var(--border)] transition-colors"
        >
          {t('ai.viewProduct')}
        </Link>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!canAdd}
          className="flex-1 text-center text-[11px] font-medium px-2 py-1.5 rounded-lg bg-accent text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t('buttons.addToCart')}
        </button>
      </div>
    </div>
  )
}

/** Ha a ProductsContext még nem töltötte be a katalógust, az API snippetből is kirajzolható a kártya. */
function ChatProductSnippetCard({
  product,
  alternative = false,
  onNavigate,
}: {
  product: ChatProductSnippet
  alternative?: boolean
  onNavigate?: () => void
}) {
  const { t } = useLocale()
  const { addItem } = useCart()
  const { toast } = useToast()
  const { getProductById: getProductByIdFromContext } = useProducts()
  const productHref = `/termek/${product.slug}`
  const priceHuf =
    product.discountPriceHuf != null && product.discountPriceHuf < product.priceHuf
      ? product.discountPriceHuf
      : product.priceHuf
  const hasDiscount =
    product.discountPriceHuf != null && product.discountPriceHuf < product.priceHuf

  const handleAddToCart = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const full =
      getProductByIdFromContext(product.id) ?? getProductByIdFromData(product.id)
    if (full) {
      addItem(full.id, 1, undefined, full)
    } else {
      addItem(product.id, 1, undefined, {
        id: product.id,
        slug: product.slug,
        name: product.name,
        nameEn: product.name,
        priceHuf: product.priceHuf,
        priceEur: Math.round(product.priceHuf / 400),
        discountPriceHuf: product.discountPriceHuf ?? undefined,
        condition: 'Új',
        category: product.category || 'Egyéb',
        image: product.image || '',
        images: product.image ? [product.image] : [],
        stock: -1,
        description: '',
      })
    }
    toast(t('ai.addedToCart') || t('cart.toastAdded'))
  }

  return (
    <div className="rounded-xl bg-background/70 border border-[var(--border)] overflow-hidden">
      <div className="flex gap-2.5 p-2">
        <Link
          href={productHref}
          onClick={onNavigate}
          className="relative w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-[var(--border)] focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <ChatProductThumb image={product.image} alt={product.name} />
        </Link>
        <div className="min-w-0 flex-1">
          {alternative && (
            <span className="mb-0.5 inline-flex rounded-full border border-amber-500/50 bg-amber-500/15 px-1.5 py-px text-[10px] font-semibold text-amber-800 dark:text-amber-200">
              {t('ai.alternativeBadge')}
            </span>
          )}
          <Link
            href={productHref}
            onClick={onNavigate}
            className="text-xs font-medium text-foreground line-clamp-2 leading-snug hover:underline"
          >
            {product.name}
          </Link>
          <div className="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
            {hasDiscount && (
              <span className="text-[10px] text-muted line-through">
                <StorefrontPrice huf={product.priceHuf} className="text-[10px] text-muted" showEuroHintOnHu={false} />
              </span>
            )}
            <StorefrontPrice
              huf={priceHuf}
              className={`text-xs font-semibold ${hasDiscount ? 'text-discount' : 'text-foreground'}`}
              showEuroHintOnHu={false}
            />
          </div>
        </div>
      </div>
      <div className="flex gap-1.5 px-2 pb-2">
        <Link
          href={productHref}
          onClick={onNavigate}
          className="flex-1 text-center text-[11px] font-medium px-2 py-1.5 rounded-lg border border-[var(--border)] text-foreground hover:bg-[var(--border)] transition-colors"
        >
          {t('ai.viewProduct')}
        </Link>
        <button
          type="button"
          onClick={handleAddToCart}
          className="flex-1 text-center text-[11px] font-medium px-2 py-1.5 rounded-lg bg-accent text-white hover:opacity-90 transition-opacity"
        >
          {t('buttons.addToCart')}
        </button>
      </div>
    </div>
  )
}

function ChatProductThumb({ image, alt }: { image?: string; alt: string }) {
  const { t } = useLocale()
  const hasImage = !!image && (image.startsWith('/') || image.startsWith('http'))
  const isLocalImage = !!image?.startsWith('/')

  if (!hasImage || !image) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-muted text-[10px] px-1 text-center">
        {t('product.noImage')}
      </div>
    )
  }

  if (isLocalImage) {
    return <Image src={image} alt={alt} fill className="object-cover" sizes="56px" />
  }

  return (
    <img
      src={image}
      alt={alt}
      className="absolute inset-0 w-full h-full object-cover"
      referrerPolicy="no-referrer"
    />
  )
}

function ChatBubbleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  )
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
  )
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

function WaveIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 4c-1.5 2.5-2 4.5-2 6.5a2 2 0 004 0C14 8.5 13.5 6.5 12 4zm0 8v8m-4-3h8"
      />
    </svg>
  )
}

