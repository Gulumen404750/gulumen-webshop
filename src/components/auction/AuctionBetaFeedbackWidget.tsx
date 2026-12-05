'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useLocale } from '@/context/LocaleContext'
import { usePathname } from 'next/navigation'
import { MessageSquareWarning, X, Upload, Trash2 } from 'lucide-react'
import { mobileFabCircleClass, mobileFabRight } from '@/lib/mobile-fab-layout'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { isAllowedImageFile } from '@/lib/image-file-validation'
import { MAX_IMAGE_INPUT_SIZE } from '@/lib/image-limits'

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
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pickedFile, setPickedFile] = useState<File | null>(null)

  useBodyScrollLock(open)

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function clearImage() {
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setPickedFile(null)
    setScreenshotUrl('')
    setUploadError('')
  }

  async function onPickFile(file: File | null) {
    clearImage()
    if (!file) return
    if (file.size > MAX_IMAGE_INPUT_SIZE) {
      setUploadError(t('auction.beta.feedback.uploadTooLarge'))
      return
    }
    if (!isAllowedImageFile(file)) {
      setUploadError(t('auction.beta.feedback.uploadInvalidType'))
      return
    }
    setPickedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setUploadError('')
  }

  async function uploadScreenshot(): Promise<string | undefined> {
    if (!pickedFile) return screenshotUrl.trim() || undefined
    setUploading(true)
    setUploadError('')
    try {
      const fd = new FormData()
      fd.append('file', pickedFile)
      const res = await fetch('/api/auction/beta-feedback/upload', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setUploadError(t('auction.beta.feedback.uploadFailed'))
        return undefined
      }
      return typeof data.url === 'string' ? data.url : undefined
    } catch {
      setUploadError(t('auction.beta.feedback.uploadFailed'))
      return undefined
    } finally {
      setUploading(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (message.trim().length < 8 || uploading) return
    setStatus('sending')
    try {
      const url = await uploadScreenshot()
      if (pickedFile && !url) {
        setStatus('err')
        return
      }
      const res = await fetch('/api/auction/beta-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          message: message.trim(),
          screenshotUrl: url || screenshotUrl.trim() || undefined,
          email: email.trim() || undefined,
          pageUrl: pathname,
          locale,
        }),
      })
      setStatus(res.ok ? 'ok' : 'err')
      if (res.ok) {
        setMessage('')
        clearImage()
        setEmail('')
        setTimeout(() => setOpen(false), 1200)
      }
    } catch {
      setStatus('err')
    }
  }

  function close() {
    setOpen(false)
    setStatus('idle')
  }

  const inputClass =
    'mt-1 w-full rounded-lg border border-[var(--border)] bg-white dark:bg-[#131b2e] text-foreground px-3 py-2'

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed z-[285] flex items-center justify-center rounded-full bg-violet-600 text-white shadow-lg hover:bg-violet-500 active:scale-95 transition-transform ${mobileFabCircleClass} max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom)+0.75rem)] md:bottom-6`}
          style={{ right: mobileFabRight }}
          aria-label={t('auction.beta.feedback.button')}
        >
          <MessageSquareWarning className="h-5 w-5 shrink-0" aria-hidden />
          <span className="sr-only">{t('auction.beta.feedback.button')}</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[400] flex max-md:items-end md:items-center md:justify-center md:p-4"
          role="dialog"
          aria-modal
          aria-labelledby="beta-feedback-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/65 md:bg-black/60"
            aria-label={t('buttons.close')}
            onClick={close}
          />
          <form
            onSubmit={submit}
            className="relative z-[1] flex w-full max-w-md flex-col max-h-[min(92dvh,100%)] md:max-h-[min(88vh,40rem)] rounded-t-2xl md:rounded-2xl border border-[var(--border)] bg-white dark:bg-[#0c1222] shadow-2xl fab-sheet-enter max-md:pb-[env(safe-area-inset-bottom)]"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3 shrink-0 bg-white dark:bg-[#0c1222] rounded-t-2xl md:rounded-t-2xl">
              <h2 id="beta-feedback-title" className="font-heading font-semibold text-foreground pr-2">
                {t('auction.beta.feedback.title')}
              </h2>
              <button
                type="button"
                onClick={close}
                className="shrink-0 rounded-lg p-2 text-muted hover:bg-[var(--border)] hover:text-foreground"
                aria-label={t('buttons.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3 min-h-0 bg-white dark:bg-[#0c1222]">
              <label className="block text-sm text-foreground">
                {t('auction.beta.feedback.kind')}
                <select
                  className={inputClass}
                  value={kind}
                  onChange={(e) => setKind(e.target.value as Kind)}
                >
                  <option value="bug">{t('auction.beta.feedback.kindBug')}</option>
                  <option value="suggestion">{t('auction.beta.feedback.kindSuggestion')}</option>
                  <option value="feedback">{t('auction.beta.feedback.kindFeedback')}</option>
                </select>
              </label>
              <label className="block text-sm text-foreground">
                {t('auction.beta.feedback.message')}
                <textarea
                  required
                  minLength={8}
                  rows={4}
                  className={inputClass}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>

              <div className="block text-sm text-foreground">
                <span>{t('auction.beta.feedback.screenshotUpload')}</span>
                <ScreenshotUploadField
                  t={t}
                  previewUrl={previewUrl}
                  uploading={uploading}
                  uploadError={uploadError}
                  onPick={(f) => void onPickFile(f)}
                  onClear={clearImage}
                />
                <p className="mt-2 text-xs text-muted">{t('auction.beta.feedback.screenshotUrlOptional')}</p>
                <input
                  type="url"
                  className={inputClass}
                  value={screenshotUrl}
                  onChange={(e) => setScreenshotUrl(e.target.value)}
                  placeholder="https://"
                  disabled={!!pickedFile}
                />
              </div>

              <label className="block text-sm text-foreground">
                {t('auction.beta.feedback.email')}
                <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {status === 'ok' && <p className="text-sm text-green-600">{t('auction.beta.feedback.sent')}</p>}
              {status === 'err' && <p className="text-sm text-red-600">{t('auction.beta.feedback.error')}</p>}
            </div>

            <footer className="flex gap-2 justify-end border-t border-[var(--border)] px-4 py-3 shrink-0 bg-white dark:bg-[#0c1222] rounded-b-none md:rounded-b-2xl">
              <button type="button" className="px-3 py-2 text-sm text-muted" onClick={close}>
                {t('buttons.cancel')}
              </button>
              <button
                type="submit"
                disabled={status === 'sending' || uploading}
                className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium disabled:opacity-50"
              >
                {uploading ? t('auction.beta.feedback.uploading') : t('auction.beta.feedback.submit')}
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  )
}

function ScreenshotUploadField({
  t,
  previewUrl,
  uploading,
  uploadError,
  onPick,
  onClear,
}: {
  t: (k: string) => string
  previewUrl: string | null
  uploading: boolean
  uploadError: string
  onPick: (f: File | null) => void
  onClear: () => void
}) {
  return (
    <div className="mt-2 space-y-2">
      {previewUrl && (
        <div className="relative w-full max-w-[12rem] aspect-[4/3] rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--border)]">
          <Image src={previewUrl} alt="" fill className="object-cover" unoptimized />
          <button
            type="button"
            onClick={onClear}
            className="absolute top-1 right-1 rounded-full bg-black/70 p-1.5 text-white"
            aria-label={t('auction.beta.feedback.removeImage')}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-dashed border-violet-400/50 px-3 py-2 text-sm text-violet-700 dark:text-violet-300 hover:bg-violet-500/10">
        <Upload className="h-4 w-4" />
        {uploading ? t('auction.beta.feedback.uploading') : t('auction.beta.feedback.pickImage')}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
          className="sr-only"
          disabled={uploading}
          onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        />
      </label>
      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
    </div>
  )
}