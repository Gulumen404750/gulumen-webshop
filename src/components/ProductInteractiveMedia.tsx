'use client'

import dynamic from 'next/dynamic'
import type { Product } from '@/lib/data'
import { resolveProductInteractiveMedia } from '@/lib/product-interactive-media'
import { ProductFrames360Spin } from '@/components/ProductFrames360Spin'
import { ModelLoadingPlaceholder } from '@/components/ModelLoadingPlaceholder'

const ProductGlbSpin = dynamic(
  () => import('@/components/ProductGlbSpin').then((m) => m.ProductGlbSpin),
  { ssr: false, loading: () => <ModelLoadingPlaceholder /> }
)

const ProductModelViewer = dynamic(
  () => import('@/components/ProductModelViewer').then((m) => m.ProductModelViewer),
  { ssr: false, loading: () => <ModelLoadingPlaceholder /> }
)

type Props = {
  product: Product
  productName: string
  posterUrl: string
  mode: 'card' | 'page'
  paused?: boolean
  onPauseToggle?: () => void
  selectedColorHex?: string
  className?: string
}

export function ProductInteractiveMedia({
  product,
  productName,
  posterUrl,
  mode,
  paused = false,
  onPauseToggle,
  selectedColorHex,
  className = '',
}: Props) {
  const media = resolveProductInteractiveMedia(product)

  if (media.kind === 'glb') {
    if (product.isColorable && mode === 'page') {
      return (
        <ProductModelViewer
          src={media.glbUrl}
          alt={productName}
          className={className}
          selectedColorHex={selectedColorHex}
          showFilamentColorSelector={false}
          enableFullscreen
          showMobileHint={false}
          rotationPaused={paused}
          onRotationPauseToggle={onPauseToggle}
        />
      )
    }
    return (
      <ProductGlbSpin
        glbUrl={media.glbUrl}
        alt={productName}
        mode={mode}
        productName={productName}
        className={className}
        rotationPaused={paused}
        onRotationPauseToggle={mode === 'page' ? onPauseToggle : undefined}
        enableLightbox={mode === 'page'}
      />
    )
  }

  if (media.kind === 'frames360') {
    return (
      <ProductFrames360Spin
        frames={media.frames}
        alt={productName}
        poster={posterUrl}
        mode={mode}
        paused={paused}
        onPauseToggle={onPauseToggle}
        className={className}
      />
    )
  }

  return null
}