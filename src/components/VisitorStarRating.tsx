'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'
import {
  VISITOR_RATINGS_ENABLED,
  clampStars,
  parseStoredRating,
  serializeRating,
  storageKeyForVariant,
  type VisitorRatingRecord,
} from '@/lib/visitor-ratings'

type Props = {
  variant: 'site' | 'product'
  productId?: string
}

export function VisitorStarRating({ variant, productId }: Props) {
  const { t } = useLocale()
  const titleId = useId()
  const [hydrated, setHydrated] = useState(false)
  const [editing, setEditing] = useState(true)
  const [hoverStars, setHoverStars] = useState(0)
  const [selectedStars, setSelectedStars] = useState(0)
  const [comment, setComment] = useState('')
  const [saved, setSaved] = useState<VisitorRatingRecord | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const storageKey = storageKeyForVariant(variant, productId)
  const titleKey = variant === 'site' ? 'visitorRating.titleSite' : 'visitorRating.titleProduct'

  useEffect(() => {
    if (!VISITOR_RATINGS_ENABLED || !storageKey || typeof window === 'undefined') return
    setHydrated(true)
    const existing = parseStoredRating(localStorage.getItem(storageKey))
    if (existing) {
      setSaved(existing)
      setSelectedStars(existing.stars)
      setComment(existing.comment ?? '')
      setEditing(false)
    }
  }, [storageKey])

  const handleSubmit = useCallback(() => {
    if (!storageKey || selectedStars < 1) return
    setSubmitting(true)
    try {
      const record: VisitorRatingRecord = {
        stars: clampStars(selectedStars),
        comment: comment.trim() || undefined,
        savedAt: new Date().toISOString(),
      }
      localStorage.setItem(storageKey, serializeRating(record))
      setSaved(record)
      setEditing(false)
    } finally {
      setSubmitting(false)
    }
  }, [comment, selectedStars, storageKey])

  if (!VISITOR_RATINGS_ENABLED || !storageKey) return null

  const activeStars = hoverStars || selectedStars

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 sm:p-8"
      data-visitor-rating={variant}
    >
      <h3 id={titleId} className="font-heading text-lg sm:text-xl font-semibold text-foreground text-center">
        {t(titleKey)}
      </h3>
      <p className="mt-2 text-sm text-muted text-center">{t('visitorRating.hint')}</p>

      {hydrated && saved && !editing ? (
        <div className="mt-6 text-center space-y-3">
          <div className="flex justify-center gap-0.5" aria-label={t('visitorRating.starsLabel')}>
            {Array.from({ length: saved.stars }).map((_, i) => (
              <span key={i} className="text-amber-400 text-xl" aria-hidden>
                ★
              </span>
            ))}
          </div>
          <p className="text-foreground font-medium">{t('visitorRating.yourStars', { n: saved.stars })}</p>
          {saved.comment ? (
            <p className="text-sm text-muted leading-relaxed">&ldquo;{saved.comment}&rdquo;</p>
          ) : null}
          <p className="text-sm text-muted">{t('visitorRating.thanks')}</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {t('visitorRating.edit')}
          </button>
        </div>
      ) : (
        <div className="mt-6 max-w-md mx-auto space-y-4">
          <div>
            <p className="text-sm font-medium text-foreground mb-2 text-center">{t('visitorRating.starsLabel')}</p>
            <div
              className="flex justify-center gap-1"
              role="radiogroup"
              aria-label={t('visitorRating.starsLabel')}
              onMouseLeave={() => setHoverStars(0)}
            >
              {Array.from({ length: 5 }).map((_, index) => {
                const starValue = index + 1
                const filled = starValue <= activeStars
                return (
                  <button
                    key={starValue}
                    type="button"
                    role="radio"
                    aria-checked={selectedStars === starValue}
                    aria-label={t('visitorRating.starPick', { n: starValue })}
                    className={`text-2xl sm:text-3xl px-1 transition-colors ${
                      filled ? 'text-amber-400' : 'text-[var(--border)] hover:text-amber-300'
                    }`}
                    onMouseEnter={() => setHoverStars(starValue)}
                    onFocus={() => setHoverStars(starValue)}
                    onBlur={() => setHoverStars(0)}
                    onClick={() => setSelectedStars(starValue)}
                  >
                    {filled ? '★' : '☆'}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor={`${titleId}-comment`} className="block text-sm font-medium text-foreground mb-1">
              {t('visitorRating.commentLabel')}
            </label>
            <textarea
              id={`${titleId}-comment`}
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('visitorRating.commentPlaceholder')}
              className="w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted"
            />
          </div>

          <button
            type="button"
            disabled={selectedStars < 1 || submitting}
            onClick={handleSubmit}
            className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-heading font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('visitorRating.submit')}
          </button>
        </div>
      )}
    </section>
  )
}