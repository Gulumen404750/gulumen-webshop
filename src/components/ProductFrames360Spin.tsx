'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { SafeProductImage } from '@/components/SafeProductImage'
import { cdnGalleryMainUrl } from '@/lib/cdn'
import { useLocale } from '@/context/LocaleContext'

const FRAME_MS = 80

type Props = {
  frames: string[]
  alt: string
  poster: string
  mode: 'card' | 'page'
  paused: boolean
  onPauseToggle?: () => void
  className?: string
}

export function ProductFrames360Spin({
  frames,
  alt,
  poster,
  mode,
  paused,
  onPauseToggle,
  className = '',
}: Props) {
  const { t } = useLocale()
  const [frameIndex, setFrameIndex] = useState(0)
  const [reduced, setReduced] = useState(false)
  const dragRef = useRef({ active: false, startX: 0, startIndex: 0 })

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (mode !== 'page' || paused || reduced || frames.length < 2) return
    const id = window.setInterval(() => {
      setFrameIndex((i) => (i + 1) % frames.length)
    }, FRAME_MS)
    return () => clearInterval(id)
  }, [mode, paused, reduced, frames.length])

  const onPointerDown = (e: React.PointerEvent) => {
    if (mode === 'card') return
    dragRef.current = { active: true, startX: e.clientX, startIndex: frameIndex }
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || frames.length === 0) return
    const delta = e.clientX - dragRef.current.startX
    const steps = Math.round(delta / 18)
    const len = frames.length
    const next = ((dragRef.current.startIndex + steps) % len + len) % len
    setFrameIndex(next)
  }

  const onPointerUp = () => {
    dragRef.current.active = false
  }

  const src = frames[frameIndex] ?? poster

  const showPause = mode === 'page' && onPauseToggle && !reduced

  return (
    <div
      className={`relative w-full h-full ${mode === 'page' ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="product-frames360-spin"
    >
      <SafeProductImage
        src={cdnGalleryMainUrl(src)}
        alt={alt}
        fit="contain"
        fill
        sizes={mode === 'card' ? '(max-width: 640px) 50vw' : '(max-width: 1024px) 100vw, 50vw'}
        priority={mode === 'page'}
        optimize
      />
      {showPause && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onPauseToggle?.()
          }}
          className="absolute bottom-3 right-3 z-10 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white hover:bg-black/70"
        >
          {paused ? t('product.spinResume') : t('product.spinPause')}
        </button>
      )}
    </div>
  )
}