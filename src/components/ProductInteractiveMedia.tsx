'use client'

import dynamic from 'next/dynamic'
import type { Product } from '@/lib/data'
import { approvedProductModelUrl, verifiedArModelForProduct, verifiedProductCamera } from '@/lib/product-3d-preview'

const ProductModelViewer = dynamic(
  () => import('@/components/ProductModelViewer').then((m) => m.ProductModelViewer),
  { ssr: false, loading: () => null }
)

type Props = {
  product: Product
  productName: string
  mode: 'card' | 'page'
  active?: boolean
  paused?: boolean
  onPauseToggle?: () => void
  selectedColorHex?: string
  posterUrl?: string
  onModelError?: () => void
  onArActionChange?: (action: (() => void) | null) => void
  className?: string
}

/** The caller always keeps its selected-color still beneath this optional 3D layer. */
export function ProductInteractiveMedia({ product, productName, mode, active = true, paused = false, onPauseToggle, selectedColorHex, posterUrl, onModelError, onArActionChange, className = '' }: Props) {
  const url = approvedProductModelUrl(product.modelUrl)
  const camera = verifiedProductCamera(product, posterUrl, selectedColorHex)
  if (!url || (mode === 'card' && !camera)) return null
  return (
    <ProductModelViewer
      src={url}
      alt={productName}
      className={className}
      mode={mode}
      active={active}
      selectedColorHex={selectedColorHex}
      verifiedCamera={camera}
      showFilamentColorSelector={false}
      enableFullscreen={mode === 'page'}
      rotationPaused={paused}
      onRotationPauseToggle={mode === 'page' ? onPauseToggle : undefined}
      onModelError={onModelError}
      verifiedAr={mode === 'page' ? verifiedArModelForProduct(product) : undefined}
      onArActionChange={onArActionChange}
    />
  )
}
