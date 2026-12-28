'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { SafeProductImage } from '@/components/SafeProductImage'
import { frameDisplayUrl, playbackFrameUrl, resolveFrameUrl } from '@/lib/frame-url'
import { useLocale } from '@/context/LocaleContext'

const FRAME_MS = 80
const PRELOAD_TIMEOUT_MS = 12_000

type Props = {
  frames: string[]
  alt: string
  poster: string
  mode: 'card' | 'page'
  paused: boolean
  onPauseToggle?: () => void
  className?: string
}

function loadOne(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = url
  })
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
  const [framesReady, setFramesReady] = useState(frames.length < 2)
  // Kockánként a működő cím. Lejátszás közben így nem indul újra kérés a hiányzó változatra.
  const [resolved, setResolved] = useState<Record<string, string>>({})
  const dragRef = useRef({ active: false, startX: 0, startIndex: 0 })

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    let cancelled = false
    if (frames.length < 2) {
      setFramesReady(true)
      return
    }
    setFramesReady(false)
    const found: Record<string, string> = {}
    const timeout = window.setTimeout(() => {
      if (cancelled) return
      setResolved({ ...found })
      setFramesReady(true)
    }, PRELOAD_TIMEOUT_MS)
    Promise.all(
      frames.map(async (frame) => {
        found[frame] = await resolveFrameUrl(frame, loadOne)
      })
    ).then(() => {
      if (cancelled) return
      setResolved({ ...found })
      setFramesReady(true)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [frames])

  useEffect(() => {
    if (mode !== 'page' || paused || reduced || !framesReady || frames.length < 2) return
    const id = window.setInterval(() => {
      setFrameIndex((i) => (i + 1) % frames.length)
    }, FRAME_MS)
    return () => clearInterval(id)
  }, [mode, paused, reduced, framesReady, frames.length])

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

  const raw = framesReady ? (frames[frameIndex] ?? poster) : poster
  const playing = framesReady && frames.length > 1
  const original = frameDisplayUrl(raw).fallback
  const src = playing ? playbackFrameUrl(raw, resolved) : frameDisplayUrl(raw).src
  const showPause = mode === 'page' && onPauseToggle && !reduced

  return (
    <div
      className={`relative w-full h-full ${mode === 'page' ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="product-frames360-spin"
      data-frames-ready={framesReady ? 'true' : 'false'}
    >
      <SafeProductImage
        src={src}
        fallbackSrc={original}
        alt={alt}
        fit="contain"
        fill
        sizes={mode === 'card' ? '(max-width: 640px) 50vw' : '(max-width: 1024px) 100vw, 50vw'}
        priority={mode === 'page'}
        preferNative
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
