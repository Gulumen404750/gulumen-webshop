'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cdnGalleryMainUrl, resolveImageUrl } from '@/lib/cdn'
import { useProductGalleryPreload, waitGalleryImageCached } from '@/hooks/useProductGalleryPreload'

type Props = {
  images: string[]
  activeIndex: number
  alt: string
  className?: string
  sizes?: string
  priority?: boolean
}

/**
 * Termékoldal fő galériakép: előző kép marad, amíg az új betölt; gyors kattintásnál az utolsó nyer.
 * Bunny CDN méretezett URL, Next.js image proxy nélkül.
 */
export function ProductPageMainGalleryImage({
  images,
  activeIndex,
  alt,
  className = '',
  priority = false,
}: Props) {
  const preloadCache = useProductGalleryPreload(images, activeIndex)
  const imagesKey = useMemo(() => images.join('\0'), [images])
  const latestIndexRef = useRef(activeIndex)
  latestIndexRef.current = activeIndex

  const [layerA, setLayerA] = useState(() => ({
    src: cdnGalleryMainUrl(images[activeIndex] ?? ''),
    visible: true,
  }))
  const [layerB, setLayerB] = useState<{ src: string; visible: boolean } | null>(null)
  const frontIsARef = useRef(true)

  const commitSrc = useCallback((src: string) => {
    if (frontIsARef.current) {
      setLayerB({ src, visible: true })
      setLayerA((prev) => ({ ...prev, visible: false }))
      frontIsARef.current = false
    } else {
      setLayerA({ src, visible: true })
      setLayerB((prev) => (prev ? { ...prev, visible: false } : null))
      frontIsARef.current = true
    }
  }, [])

  useEffect(() => {
    const src = cdnGalleryMainUrl(resolveImageUrl(images[activeIndex] ?? ''))
    setLayerA({ src, visible: true })
    setLayerB(null)
    frontIsARef.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps -- csak új galérialista
  }, [imagesKey])

  useEffect(() => {
    const targetIndex = activeIndex
    const raw = images[targetIndex]
    if (!raw) return
    const nextSrc = cdnGalleryMainUrl(resolveImageUrl(raw))

    const currentFront = frontIsARef.current
      ? layerA.visible
        ? layerA.src
        : layerB?.src
      : layerB?.visible
        ? layerB?.src
        : layerA.src

    if (currentFront === nextSrc) return

    let cancelled = false

    void (async () => {
      await waitGalleryImageCached(preloadCache, raw)
      if (cancelled || latestIndexRef.current !== targetIndex) return

      const img = new window.Image()
      img.decoding = 'async'
      await new Promise<void>((resolve) => {
        if (img.complete && img.naturalWidth > 0) {
          resolve()
          return
        }
        img.onload = () => resolve()
        img.onerror = () => resolve()
        img.src = nextSrc
      })
      if (cancelled || latestIndexRef.current !== targetIndex) return
      commitSrc(nextSrc)
    })()

    return () => {
      cancelled = true
    }
    // layer state intentionally excluded – only react to index / image list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, images, commitSrc, preloadCache])

  const renderImg = (src: string, visible: boolean, isPriority: boolean) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`absolute inset-0 w-full h-full max-w-full object-contain transition-opacity duration-150 ${
        visible ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
      } ${className}`}
      referrerPolicy="no-referrer"
      decoding={isPriority ? 'sync' : 'async'}
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : 'auto'}
      onError={(e) => {
        const el = e.currentTarget
        if (el.dataset.fallback === '1') return
        el.dataset.fallback = '1'
        el.src = '/img/placeholder-product.svg'
      }}
    />
  )

  return (
    <>
      {renderImg(layerA.src, layerA.visible, priority && layerA.visible)}
      {layerB && renderImg(layerB.src, layerB.visible, false)}
    </>
  )
}