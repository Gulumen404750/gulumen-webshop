'use client'

import { useState } from 'react'
import { useLocale } from '@/context/LocaleContext'
import { usePathname } from 'next/navigation'
import { MessageSquareWarning } from 'lucide-react'

type Kind = 'bug' | 'suggestion' | 'feedback'

export function AuctionBetaFeedbackWidget() {
  const { t, locale } = useLocale()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>('bug')
  const [message, setMessage] = useState('')
  const [screenshotUrl, setScreenshotUrl] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (message.trim().length < 8) return
    setStatus('sending')
    try {
      const res = await fetch('/api/auction/beta-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          message: message.trim(),
          screenshotUrl: screenshotUrl.trim() || undefined,
          email: email.trim() || undefined,
          pageUrl: pathname,
          locale,
        }),
      })
      setStatus(res.ok ? 'ok' : 'err')
      if (res.ok) {
        setMessage('')
        setScreenshotUrl('')
        setTimeout(() => setOpen(false), 1200)
      }
    } catch {
      setStatus('err')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-[280] flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg hover:bg-violet-500 md:bottom-6"
      >
        <MessageSquareWarning className="h-4 w-4" aria-hidden />
        {t('auction.beta.feedback.button')}
      </button>
      {open && (
        <div className="fixed inset-0 z-[400] flex items-end sm:items-center justify-center p-4 bg-black/40" role="dialog" aria-modal>
          <form
            onSubmit={submit}
            className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-xl space-y-3"
          >
            <h2 className="font-heading font-semibold text-foreground">{t('auction.beta.feedback.title')}</h2>
            <label className="block text-sm">
              {t('auction.beta.feedback.kind')}
              <select
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2"
                value={kind}
                onChange={(e) => setKind(e.target.value as Kind)}
              >
                <option value="bug">{t('auction.beta.feedback.kindBug')}</option>
                <option value="suggestion">{t('auction.beta.feedback.kindSuggestion')}</option>
                <option value="feedback">{t('auction.beta.feedback.kindFeedback')}</option>
              </select>
            </label>
            <label className="block text-sm">
              {t('auction.beta.feedback.message')}
              <textarea
                required
                minLength={8}
                rows={4}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              {t('auction.beta.feedback.screenshot')}
              <input
                type="url"
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2"
                value={screenshotUrl}
                onChange={(e) => setScreenshotUrl(e.target.value)}
                placeholder="https://"
              />
            </label>
            <label className="block text-sm">
              {t('auction.beta.feedback.email')}
              <input
                type="email"
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {status === 'ok' && <p className="text-sm text-green-600">{t('auction.beta.feedback.sent')}</p>}
            {status === 'err' && <p className="text-sm text-red-600">{t('auction.beta.feedback.error')}</p>}
            <div className="flex gap-2 justify-end pt-1">
              <button type="button" className="px-3 py-2 text-sm text-muted" onClick={() => setOpen(false)}>
                {t('buttons.cancel')}
              </button>
              <button
                type="submit"
                disabled={status === 'sending'}
                className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium disabled:opacity-50"
              >
                {t('auction.beta.feedback.submit')}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}