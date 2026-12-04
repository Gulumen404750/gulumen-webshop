'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '@/context/LocaleContext'
import {
  PRODUCT_FRAME_IDLE_MS,
  PRODUCT_SPIN_TURN_MS,
  frameIndexFromDrag,
  turntableFrameUrls,
} from '@/lib/product-turntable'

type Mode = 'card' | 'page'

type Props = {
  frameBaseUrl: string
  frameCount: number
  alt: string
  mode: Mode
  productName?: string
  className?: string
  /** A nagy nézet saját példánya nem nyit újabb ablakot. */
  enableLightbox?: boolean
  startIndex?: number
}

const preloads = new Map<string, Promise<boolean>>()

function preloadFrames(urls: string[]): Promise<boolean> {
  const key = `${urls.length}:${urls[0] ?? ''}`
  const cached = preloads.get(key)
  if (cached) return cached
  const job = new Promise<boolean>((resolve) => {
    if (urls.length === 0) {
      resolve(false)
      return
    }
    let left = urls.length
    let failed = false
    const finish = (ok: boolean) => {
      if (!ok) failed = true
      left -= 1
      if (left === 0) resolve(!failed)
    }
    for (const url of urls) {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => finish(true)
      img.onerror = () => finish(false)
      img.src = url
    }
  }).then((ok) => {
    if (!ok) preloads.delete(key)
    return ok
  })
  preloads.set(key, job)
  return job
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

export function ProductFrameSpin({
  frameBaseUrl,
  frameCount,
  alt,
  mode,
  productName,
  className = '',
  enableLightbox = true,
  startIndex = 0,
}: Props) {
  const { t } = useLocale()
  const labelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const indexRef = useRef(startIndex)
  const urlsRef = useRef<string[]>([])
  const dragRef = useRef({ x: 0, index: 0, moved: false, active: false })
  const [ready, setReady] = useState(false)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [holding, setHolding] = useState(false)
  const [holdToken, setHoldToken] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [portalReady, setPortalReady] = useState(false)

  const show = (index: number) => {
    const urls = urlsRef.current
    const count = urls.length
    const img = imgRef.current
    if (!count || !img) return
    const next = ((index % count) + count) % count
    indexRef.current = next
    const src = urls[next]
    if (img.getAttribute('src') !== src) img.src = src
  }

  useEffect(() => {
    setPortalReady(true)
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        const onScreen = entry.isIntersecting
        setVisible(onScreen)
        if (onScreen) setNear(true)
      },
      { rootMargin: '200px', threshold: 0.15 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (!near) return
    let cancelled = false
    const urls = turntableFrameUrls({ frameBaseUrl, frameCount })
    urlsRef.current = urls
    let retry = 0
    preloadFrames(urls).then((ok) => {
      if (cancelled) return
      if (ok) {
        setReady(true)
        return
      }
      retry = window.setTimeout(() => {
        if (cancelled) return
        preloadFrames(urls).then((again) => {
          if (!cancelled && again) setReady(true)
        })
      }, 8_000)
    })
    return () => {
      cancelled = true
      window.clearTimeout(retry)
    }
  }, [near, frameBaseUrl, frameCount])

  useEffect(() => {
    if (!ready) return
    show(indexRef.current)
  }, [ready])

  useEffect(() => {
    if (!ready || !visible || reduced || holding || lightboxOpen) return
    let last = performance.now()
    let acc = 0
    let raf = 0
    const frameMs = PRODUCT_SPIN_TURN_MS / frameCount
    const tick = (now: number) => {
      if (document.hidden) {
        last = now
        raf = requestAnimationFrame(tick)
        return
      }
      acc += now - last
      last = now
      const steps = Math.floor(acc / frameMs)
      if (steps > 0) {
        acc -= steps * frameMs
        show(indexRef.current + steps)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready, visible, reduced, holding, lightboxOpen, frameCount])

  useEffect(() => {
    if (!holding) return
    const timer = window.setTimeout(() => setHolding(false), PRODUCT_FRAME_IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [holding, holdToken])

  useEffect(() => {
    if (!lightboxOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [lightboxOpen])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !ready) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, index: indexRef.current, moved: false, active: true }
    setHolding(true)
    setHoldToken((token) => token + 1)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.x
    if (Math.abs(dx) > 4) dragRef.current.moved = true
    const width = rootRef.current?.clientWidth || 320
    const pixelsPerFrame = Math.max(4, width / frameCount)
    show(frameIndexFromDrag(dragRef.current.index, dx, frameCount, pixelsPerFrame))
  }

  const onPointerUp = () => {
    dragRef.current.active = false
  }

  const onClick = (e: React.MouseEvent) => {
    if (!ready) return
    e.preventDefault()
    e.stopPropagation()
    if (!dragRef.current.moved && enableLightbox) setLightboxOpen(true)
  }

  const lightbox =
    lightboxOpen && portalReady && enableLightbox
      ? createPortal(
          <div
            className="fixed inset-0 z-[500] flex items-center justify-center bg-black p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelId}
            data-testid="product-frame-lightbox"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              aria-label={t('buttons.close')}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
            <p id={labelId} className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 text-sm text-white/80">
              {t('product.view360Hint')}
            </p>
            <ProductFrameSpin
              frameBaseUrl={frameBaseUrl}
              frameCount={frameCount}
              alt={productName ? `${productName} – ${t('product.spin360')}` : alt}
              mode="page"
              enableLightbox={false}
              startIndex={indexRef.current}
              className="relative h-[min(85vh,52rem)] w-full max-w-5xl"
            />
          </div>,
          document.body
        )
      : null

  return (
    <div
      ref={rootRef}
      className={`${className} transition-opacity duration-300 ${ready ? 'cursor-grab bg-[var(--border)] opacity-100 active:cursor-grabbing' : 'pointer-events-none bg-transparent opacity-0'}`}
      data-testid="product-frame-spin"
      data-spin-mode={mode}
      data-spin-state={ready ? 'active' : near ? 'loading' : 'poster'}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
      role={ready && enableLightbox ? 'button' : undefined}
      tabIndex={ready && enableLightbox ? 0 : undefined}
      aria-label={ready && enableLightbox ? t('product.spin360Open') : undefined}
      onKeyDown={
        ready && enableLightbox
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                setLightboxOpen(true)
              }
            }
          : undefined
      }
    >
      {ready && (
        <img
          ref={imgRef}
          alt=""
          aria-hidden
          draggable={false}
          className="h-full w-full object-contain"
        />
      )}
      {lightbox}
    </div>
  )
}
