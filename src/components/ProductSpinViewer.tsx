'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Loader2 } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import {
  frameIndexAfterDrag,
  spinFrameIntervalMs,
  turntableFrameUrls,
  PRODUCT_SPIN_DRAG_PX_PER_TURN,
  PRODUCT_SPIN_TURN_MS,
} from '@/lib/product-turntable'

const PRELOAD_TIMEOUT_MS = 15_000
const AXIS_SLOP_PX = 8
const NEAR_ROOT_MARGIN = '240px 0px'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

type Props = {
  frameBaseUrl: string
  frameCount: number
  framePattern: string
  productName: string
}

type Gesture = {
  pointerId: number
  startX: number
  startY: number
  startIndex: number
  axis: 'x' | 'y' | null
}

function preloadFrame(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(ok ? img : null)
    }
    const timer = window.setTimeout(() => finish(false), PRELOAD_TIMEOUT_MS)
    img.onload = () => finish(true)
    img.onerror = () => finish(false)
    img.decoding = 'async'
    img.src = url
  })
}

export function ProductSpinViewer({ frameBaseUrl, frameCount, framePattern, productName }: Props) {
  const { t } = useLocale()
  const rootRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const frameRef = useRef(0)
  const gestureRef = useRef<Gesture | null>(null)
  const historyPushedRef = useRef(false)
  const lightboxRef = useRef(false)
  const warmRef = useRef<HTMLImageElement[]>([])

  const [near, setNear] = useState(false)
  const [inView, setInView] = useState(false)
  const [status, setStatus] = useState<LoadStatus>('idle')
  const [firstFrameReady, setFirstFrameReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [frameIndex, setFrameIndex] = useState(0)
  const [autoSpin, setAutoSpin] = useState(true)
  const [pointerPaused, setPointerPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [pageHidden, setPageHidden] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [portalReady, setPortalReady] = useState(false)

  frameRef.current = frameIndex
  lightboxRef.current = lightboxOpen

  const urls = turntableFrameUrls({ frameBaseUrl, frameCount, framePattern })
  const ready = status === 'ready' && urls.length > 0
  const frameVisible = ready || firstFrameReady
  const label = t('product.spin360')
  const hint = t('product.view360Hint')

  useEffect(() => {
    setPortalReady(true)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReducedMotion(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const onVis = () => setPageHidden(document.hidden)
    onVis()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = !!entry?.isIntersecting
        setInView(visible)
        if (visible) setNear(true)
      },
      { rootMargin: NEAR_ROOT_MARGIN }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!near || frameCount <= 0) return
    let cancelled = false
    const frames = turntableFrameUrls({ frameBaseUrl, frameCount, framePattern })
    setStatus('loading')
    setFirstFrameReady(false)
    setFrameIndex(0)
    const loaded: HTMLImageElement[] = []
    void Promise.all(
      frames.map(async (url, index) => {
        const img = await preloadFrame(url)
        if (cancelled || !img) return false
        loaded[index] = img
        if (index === 0) setFirstFrameReady(true)
        return true
      })
    ).then((results) => {
      if (cancelled) return
      if (results.every(Boolean)) {
        warmRef.current = loaded
        setStatus('ready')
      } else {
        warmRef.current = []
        setStatus('error')
      }
    })
    return () => {
      cancelled = true
    }
  }, [near, frameBaseUrl, frameCount, framePattern, attempt])

  const spinning =
    ready && autoSpin && !pointerPaused && !reducedMotion && !pageHidden && (inView || lightboxOpen)

  useEffect(() => {
    if (!spinning) return
    const intervalMs = spinFrameIntervalMs(frameCount, PRODUCT_SPIN_TURN_MS)
    let raf = 0
    let last = performance.now()
    let acc = 0
    const tick = (now: number) => {
      acc += now - last
      last = now
      if (acc >= intervalMs) {
        const steps = Math.min(frameCount, Math.floor(acc / intervalMs))
        acc -= steps * intervalMs
        setFrameIndex((i) => (i + steps) % frameCount)
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [spinning, frameCount])

  const closeLightbox = useCallback(() => {
    lightboxRef.current = false
    setLightboxOpen(false)
    rootRef.current?.removeAttribute('inert')
    if (historyPushedRef.current) {
      historyPushedRef.current = false
      window.history.back()
    }
    stageRef.current?.focus()
  }, [])

  const openLightbox = useCallback(() => {
    if (status !== 'ready' || lightboxRef.current) return
    lightboxRef.current = true
    setLightboxOpen(true)
    if (!historyPushedRef.current) {
      window.history.pushState({ gulumenProductSpin: true }, '')
      historyPushedRef.current = true
    }
  }, [status])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    if (lightboxOpen) el.setAttribute('inert', '')
    else el.removeAttribute('inert')
  }, [lightboxOpen])

  useEffect(() => {
    if (!lightboxOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeLightbox()
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        setAutoSpin(false)
        const dir = e.key === 'ArrowRight' ? 1 : -1
        setFrameIndex((i) => (i + dir + frameCount) % frameCount)
      }
    }
    const onPop = () => {
      historyPushedRef.current = false
      lightboxRef.current = false
      setLightboxOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('popstate', onPop)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', onPop)
    }
  }, [lightboxOpen, closeLightbox, frameCount])

  const endGesture = (kind: 'tap' | 'drag' | 'scroll' | 'cancel') => {
    gestureRef.current = null
    setPointerPaused(false)
    if (kind === 'drag') setAutoSpin(false)
    if (kind === 'tap') openLightbox()
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready || e.button !== 0) return
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startIndex: frameRef.current,
      axis: null,
    }
    setPointerPaused(true)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== e.pointerId || !ready) return
    const dx = e.clientX - gesture.startX
    const dy = e.clientY - gesture.startY
    if (gesture.axis == null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_SLOP_PX) return
      if (Math.abs(dy) > Math.abs(dx)) {
        gesture.axis = 'y'
        endGesture('scroll')
        return
      }
      gesture.axis = 'x'
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (gesture.axis !== 'x') return
    setFrameIndex(frameIndexAfterDrag(gesture.startIndex, dx, frameCount, PRODUCT_SPIN_DRAG_PX_PER_TURN))
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (gesture.axis === 'x') endGesture('drag')
    else if (gesture.axis === 'y') endGesture('scroll')
    else if (e.currentTarget.dataset.spinMode === 'inline') endGesture('tap')
    else endGesture('cancel')
  }

  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== e.pointerId) return
    endGesture('cancel')
  }

  const onStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!ready) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openLightbox()
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      setAutoSpin(false)
      const dir = e.key === 'ArrowRight' ? 1 : -1
      setFrameIndex((i) => (i + dir + frameCount) % frameCount)
    }
  }

  const frameSrc = frameVisible ? urls[frameIndex] ?? urls[0] : ''
  const frameAlt = `${productName} – ${label}`

  const stage = (mode: 'inline' | 'lightbox') => (
    <div
      ref={mode === 'inline' ? stageRef : undefined}
      role={ready && mode === 'inline' ? 'button' : undefined}
      tabIndex={ready && mode === 'inline' ? 0 : undefined}
      aria-label={ready && mode === 'inline' ? t('product.spin360Open') : undefined}
      aria-busy={status === 'loading' ? true : undefined}
      data-testid={mode === 'inline' ? 'product-spin-stage' : 'product-spin-lightbox-stage'}
      data-spin-mode={mode}
      className={
        mode === 'inline'
          ? 'relative aspect-square w-full cursor-grab select-none overflow-hidden bg-transparent active:cursor-grabbing'
          : 'relative flex w-full max-w-5xl cursor-grab select-none items-center justify-center bg-transparent active:cursor-grabbing'
      }
      style={mode === 'inline' ? { touchAction: 'pan-y' } : { touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={mode === 'inline' ? onStageKeyDown : undefined}
    >
      {(status === 'idle' || (status === 'loading' && !firstFrameReady)) ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
          {near && status === 'loading' ? (
            <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : null}
          <span className="text-sm">{near && status === 'loading' ? t('product.spin360Loading') : label}</span>
        </div>
      ) : null}
      {status === 'loading' && firstFrameReady ? (
        <span className="absolute bottom-2 right-2 z-[1] text-muted">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
          <span className="sr-only">{t('product.spin360Loading')}</span>
        </span>
      ) : null}
      {status === 'error' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-sm text-muted">{t('product.spin360Error')}</p>
          <button
            type="button"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent/50"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              setStatus('idle')
              setAttempt((n) => n + 1)
            }}
          >
            {t('errors.retry')}
          </button>
        </div>
      ) : null}
      {frameVisible && frameSrc ? (
        // A kockák azonnali cseréje natív img-et kér; a Next optimizer minden lépésnél új kérést indítana.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={frameSrc}
          alt={frameAlt}
          width={512}
          height={512}
          draggable={false}
          decoding="async"
          data-testid={mode === 'inline' ? 'product-spin-frame' : 'product-spin-lightbox-frame'}
          data-frame={frameIndex}
          className={
            mode === 'inline'
              ? 'pointer-events-none absolute inset-0 h-full w-full bg-transparent object-contain'
              : 'pointer-events-none max-h-[85vh] w-auto max-w-full bg-transparent object-contain'
          }
        />
      ) : null}
    </div>
  )

  const lightbox =
    lightboxOpen && portalReady
      ? createPortal(
          <div
            className="fixed inset-0 z-[500] flex items-center justify-center bg-black p-4"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            data-testid="product-spin-lightbox"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox()
            }}
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
              aria-label={t('buttons.close')}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
            <div
              className="flex w-full max-w-5xl flex-col items-center"
              onClick={(e) => e.stopPropagation()}
            >
              {stage('lightbox')}
              <p className="pointer-events-none mt-3 text-sm text-white/80">{hint}</p>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <section
      ref={rootRef}
      className="rounded-xl border border-[var(--border)] bg-transparent"
      aria-label={label}
      data-testid="product-spin-viewer"
      data-spin-status={status}
    >
      <div className="flex items-baseline justify-between gap-3 px-3 pt-2 pb-1">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-right text-xs text-muted">{hint}</p>
      </div>
      {stage('inline')}
      {lightbox}
    </section>
  )
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}
