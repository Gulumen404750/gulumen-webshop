'use client'

import { useDisplayMoney } from '@/hooks/useDisplayMoney'

type StorefrontPriceProps = {
  huf: number
  className?: string
  /** HU-n a Ft mellett zárójelben EUR (termékkártya / PDP). */
  hintClassName?: string
  showEuroHintOnHu?: boolean
}

/** Vásárlói ár: a helyi pénznem elöl. Megbízható árfolyam nélkül az eredeti Ft. */
export function StorefrontPrice({
  huf,
  className,
  hintClassName = 'text-sm text-muted',
  showEuroHintOnHu = true,
}: StorefrontPriceProps) {
  const { money, displayCurrency, rateReliable, formatEur, hufToEur, originalHuf } = useDisplayMoney()
  const primary = money(huf)
  const showConvertedOriginal = displayCurrency !== 'HUF' && rateReliable
  const showEuroHint = showEuroHintOnHu && displayCurrency === 'HUF' && rateReliable
  return (
    <>
      <span className={className}>{primary}</span>
      {showConvertedOriginal ? (
        <span className={hintClassName}> ({originalHuf(huf)})</span>
      ) : showEuroHint ? (
        <span className={hintClassName}> (€{formatEur(hufToEur(huf))})</span>
      ) : null}
    </>
  )
}
