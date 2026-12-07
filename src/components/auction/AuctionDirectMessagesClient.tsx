'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from '@/context/LocaleContext'
import {
  decryptFromUser,
  ensureAuctionMessagingKeysPublished,
  encryptForUser,
} from '@/lib/auction-messaging-client'

type Conv = {
  id: string
  counterpartyLabel: string
  buyerUserId: string
  sellerUserId: string
  sellerProfileId: string
  contextListingId?: string | null
  contextListingTitle?: string | null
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
  const { t } = useLocale()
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
      setError('Az üzenetküldés jelenleg nem elérhető. Próbáld újra később.')
      return
    }
    const data = await res.json()
    setConversations(data.conversations ?? [])
  }, [])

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
          decoded.push({ ...m, plain: '[Titkosított üzenet – nem olvasható]' })
        }
      }
      setMessages(decoded)
    },
    []
  )

  useEffect(() => {
    void (async () => {
      try {
        await ensureAuctionMessagingKeysPublished()
        await loadConversations()
      } catch {
        setError('Helyi titkosítási kulcs nem állítható be.')
      } finally {
        setLoading(false)
      }
    })()
  }, [loadConversations])

  useEffect(() => {
    if (!selectedId) return
    void loadMessages(selectedId)
  }, [selectedId, loadMessages])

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
      await loadConversations()
    }
  }

  if (loading) return <p className="text-sm text-muted">Betöltés…</p>
  if (error) return <p className="text-sm text-amber-700">{error}</p>

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      <ul className="space-y-1 text-sm border rounded-xl p-2">
        {conversations.map((c) => (
          <li key={c.id}>
            <a
              href={`/auction/uzenetek?c=${c.id}`}
              className={`block rounded-lg px-2 py-1.5 ${c.id === selectedId ? 'bg-violet-500/15 font-medium' : ''}`}
            >
              {c.counterpartyLabel}
            </a>
          </li>
        ))}
        {conversations.length === 0 && (
          <li className="text-muted px-2">Még nincs beszélgetés.</li>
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
                placeholder="Írj üzenetet…"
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
                Küldés
              </button>
            </MessageFooter>
          </>
        ) : (
          <p className="text-muted text-sm">Válassz beszélgetést.</p>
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