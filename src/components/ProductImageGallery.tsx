'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Image from 'next/image'
import { Lightbox } from '@/components/Lightbox'
import { cdnGalleryMainUrl, cdnThumbnailUrl, resolveImageUrl } from '@/lib/cdn'
import { isValidImageUrl, normalizeImageUrl } from '@/lib/product-images'

type ProductImageGalleryProps = {
  images: string[]
  alt: string
  className?: string
}

export function ProductImageGallery({ images, alt, className = '' }: ProductImageGalleryProps) {
  const urls = images.map(normalizeImageUrl).filter(isValidImageUrl)
  const [index, setIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const hasMultiple = urls.length > 1
  const main = urls[index] ?? urls[0] ?? ''

  useEffect(() => {
    if (index >= urls.length) setIndex(0)
  }, [urls.length, index])

  const goPrev = useCallback(() => {
    setIndex((i) => (i <= 0 ? urls.length - 1 : i - 1))
  }, [urls.length])

  const goNext = useCallback(() => {
    setIndex((i) => (i >= urls.length - 1 ? 0 : i + 1))
  }, [urls.length])

  if (urls.length === 0) {
    return (
      <div className={`aspect-square rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card-bg)] ${className}`} />
    )
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="relative aspect-square rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] overflow-hidden">
        <button
          type="button"
          className="absolute inset-0 z-0 cursor-zoom-in"
          onClick={() => setLightboxOpen(true)}
          aria-label={alt}
        >
          <Image
            src={cdnGalleryMainUrl(resolveImageUrl(main))}
            alt={alt}
            fill
            className="object-contain"
            sizes="(max-width: 768px) 100vw, 40rem"
            unoptimized
          />
        </button>
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goPrev()
              }}
              className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white"
              aria-label="Előző kép"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goNext()
              }}
              className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white"
              aria-label="Következő kép"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
      {hasMultiple && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                i === index ? 'border-violet-500' : 'border-[var(--border)]'
              }`}
            >
              <Image
                src={cdnThumbnailUrl(resolveImageUrl(url))}
                alt=""
                fill
                className="object-cover"
                sizes="64px"
                unoptimized
              />
            </button>
          ))}
        </div>
      )}
      {lightboxOpen && (
        <Lightbox
          images={urls.map((u) => resolveImageUrl(u))}
          productName={alt}
          currentIndex={index}
          onClose={() => setLightboxOpen(false)}
          onIndexChange={setIndex}
        />
      )}
    </div>
  )
}