'use client'

import { CreatorAttributionBadge } from '@/components/CreatorAttributionBadge'
import { useLocale } from '@/context/LocaleContext'

export function CreatorAttributionLegend() {
  const { t } = useLocale()
  const badgeLabel = t('product.creatorAttributionBadgeLabel')
  const legend = t('product.creatorAttributionLegend')

  return (
    <div
      className="mt-6 flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-4 py-3 text-sm text-muted"
      role="note"
      data-testid="creator-attribution-legend"
    >
      <CreatorAttributionBadge label={badgeLabel} className="mt-0.5" size={24} />
      <p className="text-foreground/90 leading-snug">{legend}</p>
    </div>
  )
}