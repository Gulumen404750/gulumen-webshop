'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from '@/context/LocaleContext'
import {
  decryptFromUser,
  ensureAuctionMessagingKeysPublished,
  encryptForUser,
} from '@/lib/auction-messaging-client'
import { notifyAuctionInboxRefresh } from '@/lib/auction-inbox-client'

type Conv = {
  id: string
  counterpartyLabel: string
  buyerUserId: string
  sellerUserId: string
  sellerProfileId: string
  contextListingId?: string | null
  contextListingTitle?: string | null
  lastMessageAt?: string | null
  lastMessageFromMe?: boolean | null
  unreadCount?: number
}

type Msg = {
  id: string
  senderUserId: string
  ciphertext: string
  iv: string
  createdAt: string
  plain?: string
}

export function AuctionDirectMessagesClient({ myUserId }: { myUserId: string }) {
  const { t, locale } = useLocale()
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('c')
  const [conversations, setConversations] = useState<Conv[]>([])
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadConversations = useCallback(async () => {
    const res = await fetch('/api/me/auction/conversations')
    if (res.status === 503) {
      setError(t('auction.messages.unavailable'))
      return
    }
    const data = await res.json()
    setConversations(data.conversations ?? [])
    notifyAuctionInboxRefresh()
  }, [t])

  const loadMessages = useCallback(
    async (conversationId: string) => {
      const res = await fetch(`/api/me/auction/conversations/${conversationId}/messages`)
      if (!res.ok) return
      const data = await res.json()
      const rows = (data.messages ?? []) as Msg[]
      const decoded: Msg[] = []
      for (const m of rows) {
        try {
          const plain = await decryptFromUser(m.senderUserId, m.ciphertext, m.iv)
          decoded.push({ ...m, plain })
        } catch {
          decoded.push({ ...m, plain: t('auction.messages.decryptError') })
        }
      }
      setMessages(decoded)
      await loadConversations()
    },
    [loadConversations]
  )

  useEffect(() => {
    void (async () => {
      try {
        await ensureAuctionMessagingKeysPublished()
        await loadConversations()
      } catch {
        setError(t('auction.messages.cryptoSetupError'))
      } finally {
        setLoading(false)
      }
    })()
  }, [loadConversations, t])

  useEffect(() => {
    if (!selectedId) return
    void loadMessages(selectedId)
  }, [selectedId, loadMessages])

  useEffect(() => {
    const id = window.setInterval(() => void loadConversations(), 12_000)
    return () => window.clearInterval(id)
  }, [loadConversations])

  async function send() {
    if (!selectedId || !draft.trim()) return
    const conv = conversations.find((c) => c.id === selectedId)
    if (!conv) return
    const recipient =
      myUserId === conv.buyerUserId ? conv.sellerUserId : conv.buyerUserId
    const enc = await encryptForUser(recipient, draft.trim(), {
      sellerProfileId: conv.sellerProfileId,
    })
    const res = await fetch(`/api/me/auction/conversations/${selectedId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enc),
    })
    if (res.ok) {
      setDraft('')
      await loadMessages(selectedId)
      notifyAuctionInboxRefresh()
    }
  }

  function formatLastAt(iso: string | null | undefined) {
    if (!iso) return ''
    try {
      return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(iso)
      )
    } catch {
      return ''
    }
  }

  if (loading) return <p className="text-sm text-muted">{t('auction.messages.loading')}</p>
  if (error) return <p className="text-sm text-amber-700">{error}</p>

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_1fr]">
      <ul className="space-y-1 text-sm border rounded-xl p-2 max-h-[70vh] overflow-y-auto">
        {conversations.map((c) => (
          <li key={c.id}>
            <a
              href={`/auction/uzenetek?c=${c.id}`}
              className={`block rounded-lg px-2 py-2 hover:bg-violet-500/10 ${
                c.id === selectedId ? 'bg-violet-500/15 font-medium' : ''
              } ${(c.unreadCount ?? 0) > 0 ? 'border-l-2 border-violet-500' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium truncate">{c.counterpartyLabel}</span>
                {(c.unreadCount ?? 0) > 0 && (
                  <span className="shrink-0 min-w-[1.1rem] rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white text-center tabular-nums">
                    {c.unreadCount! > 99 ? '99+' : c.unreadCount}
                  </span>
                )}
              </div>
              {c.lastMessageAt && (
                <p className="text-xs text-muted mt-0.5">
                  {c.lastMessageFromMe
                    ? t('auction.messages.lastFromYou')
                    : t('auction.messages.lastFromThem')}{' '}
                  · {formatLastAt(c.lastMessageAt)}
                </p>
              )}
              {c.contextListingTitle && (
                <p className="text-xs text-violet-700 dark:text-violet-300 mt-0.5 truncate">
                  {t('auction.sellerProfile.listingContextBefore')}{' '}
                  {c.contextListingTitle}
                </p>
              )}
            </a>
          </li>
        ))}
        {conversations.length === 0 && (
          <li className="text-muted px-2 py-2">{t('auction.messages.emptyInbox')}</li>
        )}
      </ul>
      <MessagePanel>
        {selectedId ? (
          <>
            {(() => {
              const conv = conversations.find((c) => c.id === selectedId)
              if (!conv?.contextListingTitle || !conv.contextListingId) return null
              return (
                <p className="mb-3 rounded-lg bg-violet-500/10 px-3 py-2 text-sm text-violet-900 dark:text-violet-100">
                  {t('auction.sellerProfile.listingContextBefore')}{' '}
                  <a
                    href={`/auction/${conv.contextListingId}`}
                    className="font-semibold underline underline-offset-2"
                  >
                    {conv.contextListingTitle}
                  </a>{' '}
                  {t('auction.sellerProfile.listingContextAfter')}
                </p>
              )
            })()}
            <ul className="mb-3 max-h-[50vh] space-y-2 overflow-y-auto text-sm">
              {messages.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-lg px-3 py-2 ${m.senderUserId === myUserId ? 'bg-violet-500/10 ml-8' : 'bg-[var(--card-bg)] mr-8 border'}`}
                >
                  {m.plain}
                </li>
              ))}
            </ul>
            <MessageFooter>
              <input
                className="flex-1 rounded-lg border px-3 py-2 text-sm"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t('auction.messages.composePlaceholder')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void send()
                  }
                }}
              />
              <button
                type="button"
                onClick={() => void send()}
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white"
              >
                {t('auction.messages.send')}
              </button>
            </MessageFooter>
          </>
        ) : (
          <p className="text-muted text-sm">{t('auction.messages.selectConversation')}</p>
        )}
      </MessagePanel>
    </div>
  )
}

function MessagePanel({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[200px] rounded-xl border p-4">{children}</div>
}

function MessageFooter({ children }: { children: React.ReactNode }) {
  return <div className="flex gap-2">{children}</div>
}