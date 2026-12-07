'use client'

import Link from 'next/link'
import { Mail } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useLocale } from '@/context/LocaleContext'
import { AUCTION_INBOX_REFRESH_EVENT } from '@/lib/auction-inbox-client'

const POLL_MS = 12_000

type Props = {
  className?: string
  onNavigate?: () => void
  layout?: 'header' | 'menu'
}

export function AuctionMessagesNavLink({ className, onNavigate, layout = 'header' }: Props) {
  const { t } = useLocale()
  const { isLoggedIn, authChecked } = useAuth()
  const [unread, setUnread] = useState(0)
  const [live, setLive] = useState(true)

  const refresh = useCallback(async () => {
    if (!isLoggedIn) {
      setUnread(0)
      return
    }
    try {
      const res = await fetch('/api/me/auction/conversations/unread', { cache: 'no-store' })
      if (res.status === 401) {
        setUnread(0)
        return
      }
      const data = (await res.json()) as { totalUnread?: number; messagingLive?: boolean }
      setUnread(Math.max(0, Number(data.totalUnread) || 0))
      setLive(data.messagingLive !== false)
    } catch {
      /* keep last badge */
    }
  }, [isLoggedIn])

  useEffect(() => {
    if (!authChecked) return
    void refresh()
    if (!isLoggedIn) return

    const id = window.setInterval(() => void refresh(), POLL_MS)
    const onFocus = () => void refresh()
    const onInbox = () => void refresh()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener(AUCTION_INBOX_REFRESH_EVENT, onInbox)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener(AUCTION_INBOX_REFRESH_EVENT, onInbox)
    }
  }, [authChecked, isLoggedIn, refresh])

  const label = t('auction.nav.messages')
  const showBadge = isLoggedIn && live && unread > 0

  return (
    <Link
      href="/auction/uzenetek"
      className={className}
      aria-label={showBadge ? `${label} (${unread})` : label}
      title={label}
      onClick={onNavigate}
    >
      <span
        className={`relative inline-flex items-center gap-1 ${layout === 'menu' ? 'w-full' : ''}`}
      >
        <Mail className="w-5 h-5 shrink-0" aria-hidden />
        {layout === 'menu' ? (
          <span className="flex-1 font-medium">{label}</span>
        ) : (
          <span className="hidden sm:inline text-xs font-medium max-w-[4.5rem] truncate">{label}</span>
        )}
        {showBadge && (
          <span
            className={
              layout === 'menu'
                ? 'ml-auto min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums'
                : 'absolute -top-1.5 -right-1 sm:-right-0.5 min-w-[1.1rem] h-[1.1rem] px-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums'
            }
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </span>
    </Link>
  )
}