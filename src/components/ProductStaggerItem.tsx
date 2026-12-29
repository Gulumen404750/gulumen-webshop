import type { CSSProperties, ReactNode } from 'react'

type Props = {
  index: number
  children: ReactNode
  className?: string
  /** Első sor elemszáma – ezeken nincs belépő animáció. */
  skipFirstRow?: number
}

/**
 * Wraps a product card so grids can play a staggered fade/slide-in.
 * Delay is capped in a 12-item wave so "load more" stays snappy.
 * Az első sor azonnal látszik (nincs stagger).
 */
export function ProductStaggerItem({
  index,
  children,
  className = '',
  skipFirstRow = 3,
}: Props) {
  const skip = index < skipFirstRow
  const style = { ['--stagger-i' as string]: skip ? 0 : index % 12 } as CSSProperties
  return (
    <div
      className={`product-stagger-item min-w-0 w-full ${skip ? 'product-stagger-item--instant' : ''} ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  )
}
