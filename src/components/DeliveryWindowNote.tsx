'use client'

import { useLocale } from '@/context/LocaleContext'
import {
  deliveryKindsForProducts,
  deliveryPhraseKey,
  type DeliveryKind,
} from '@/lib/delivery-times'

type ProductLike = { type?: string | null; category?: string | null }

type Props = {
  products?: Array<ProductLike | null | undefined>
  kinds?: DeliveryKind[]
  className?: string
}

/** A kosárban lévő típusok mondata, vagy a megadott típusok — mindig a közös konstansból. */
export function DeliveryWindowNote({ products, kinds, className }: Props) {
  const { t } = useLocale()
  const resolved = kinds ?? deliveryKindsForProducts(products ?? [])
  if (resolved.length === 0) return null

  return (
    <div className={className}>
      {resolved.map((kind) => (
        <p key={kind}>{t(deliveryPhraseKey(kind))}</p>
      ))}
    </div>
  )
}
