'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '@/context/LocaleContext'
import { applyCspNonceToScript } from '@/lib/csp-nonce-browser'
import {
  acquireCardSpinSlot,
  releaseCardSpinSlot,
  subscribeCardSpinSlots,
} from '@/lib/product-spin-slots'
import {
  PRODUCT_SPIN_CAMERA_ORBIT,
  PRODUCT_SPIN_ENVIRONMENT,
  PRODUCT_SPIN_EXPOSURE,
  PRODUCT_SPIN_MAX_DPR,
  PRODUCT_SPIN_METALNESS,
  PRODUCT_SPIN_ROUGHNESS,
  srgbHexToLinearRgba,
  PRODUCT_SPIN_SHADOW_INTENSITY,
  PRODUCT_SPIN_SHADOW_SOFTNESS,
  PRODUCT_SPIN_TONE_MAPPING,
  spinRadiansPerSecond,
} from '@/lib/product-turntable'

const MODEL_VIEWER_SCRIPT = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.1.0/model-viewer.min.js'

type Mode = 'card' | 'page'

type Props = {
  glbUrl: string
  color: string
  alt: string
  mode: Mode
  productName?: string
  className?: string
  /** A nagy nézet saját példánya nem nyit újabb ablakot. */
  enableLightbox?: boolean
}

let modelViewerReady: Promise<void> | null = null
let dprCapCount = 0
let restoreDpr: (() => void) | null = null

type SpinMaterial = {
  pbrMetallicRoughness?: {
    setBaseColorFactor?: (value: string | number[]) => void
    setMetallicFactor?: (value: number) => void
    setRoughnessFactor?: (value: number) => void
  }
}

/** A GLB-t nem írjuk. Tiszta matt műanyag a fotó színében, karc és réteg nélkül. */
function applyMattePlastic(el: HTMLElement, color: string): void {
  const materials = (el as HTMLElement & { model?: { materials?: SpinMaterial[] } }).model?.materials
  if (!materials?.length) return
  const linear = srgbHexToLinearRgba(color)
  for (const material of materials) {
    const pbr = material.pbrMetallicRoughness
    if (!pbr) continue
    try {
      pbr.setBaseColorFactor?.(linear)
      pbr.setMetallicFactor?.(PRODUCT_SPIN_METALNESS)
      pbr.setRoughnessFactor?.(PRODUCT_SPIN_ROUGHNESS)
    } catch {
      // az anyag nem PBR
    }
  }
}

function ensureModelViewer(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  if (customElements.get('model-viewer')) return Promise.resolve()
  if (modelViewerReady) return modelViewerReady
  modelViewerReady = new Promise((resolve, reject) => {
    const done = () => {
      if (customElements.get('model-viewer')) {
        resolve()
        return
      }
      customElements.whenDefined('model-viewer').then(() => resolve())
    }
    const existing = document.querySelector('script[src="' + MODEL_VIEWER_SCRIPT + '"]')
    if (existing) {
      done()
      return
    }
    const script = document.createElement('script')
    script.type = 'module'
    script.src = MODEL_VIEWER_SCRIPT
    applyCspNonceToScript(script)
    script.onload = () => done()
    script.onerror = () => reject(new Error('model-viewer'))
    document.head.appendChild(script)
  })
  return modelViewerReady
}

/** Amíg legalább egy néző él, a model-viewer a plafonozott DPR-t olvassa. */
function retainDprCap(): () => void {
  dprCapCount += 1
  if (dprCapCount === 1) {
    const proto = Object.getPrototypeOf(window) as Window
    const desc =
      Object.getOwnPropertyDescriptor(proto, 'devicePixelRatio') ??
      Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
    if (desc?.get && desc.configurable) {
      const original = desc.get
      Object.defineProperty(proto, 'devicePixelRatio', {
        configurable: true,
        enumerable: desc.enumerable,
        get() {
          const value = Number(original.call(this)) || 1
          return Math.min(value, PRODUCT_SPIN_MAX_DPR)
        },
      })
      restoreDpr = () => {
        Object.defineProperty(proto, 'devicePixelRatio', desc)
      }
    }
  }
  return () => {
    dprCapCount = Math.max(0, dprCapCount - 1)
    if (dprCapCount === 0 && restoreDpr) {
      restoreDpr()
      restoreDpr = null
    }
  }
}

export function ProductGlbSpin({
  glbUrl,
  color,
  alt,
  mode,
  productName,
  className = '',
  enableLightbox = true,
}: Props) {
  const { t } = useLocale()
  const reactId = useId()
  const slotId = `${mode}:${glbUrl}:${reactId}`
  const rootRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({ x: 0, y: 0, moved: false })
  const historyPushedRef = useRef(false)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  const [scriptReady, setScriptReady] = useState(false)
  const [inView, setInView] = useState(false)
  const [pageHidden, setPageHidden] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [failed, setFailed] = useState(false)
  const [held, setHeld] = useState(mode === 'page')
  const [shown, setShown] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [portalReady, setPortalReady] = useState(false)

  useEffect(() => {
    setPortalReady(true)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyReduced = () => setReduced(mq.matches)
    applyReduced()
    mq.addEventListener('change', applyReduced)
    const onVis = () => setPageHidden(document.hidden)
    onVis()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      mq.removeEventListener('change', applyReduced)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  useEffect(() => {
    const el = rootRef.current?.parentElement ?? rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => setInView(!!entry?.isIntersecting),
      { threshold: 0.35 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (mode !== 'card') return
    if (!inView || reduced || failed) {
      releaseCardSpinSlot(slotId)
      setHeld(false)
      return
    }
    let stopped = false
    const tryHold = () => {
      if (stopped) return
      setHeld(acquireCardSpinSlot(slotId))
    }
    tryHold()
    const unsubscribe = subscribeCardSpinSlots(tryHold)
    return () => {
      stopped = true
      unsubscribe()
      releaseCardSpinSlot(slotId)
    }
  }, [mode, inView, reduced, failed, slotId])

  const mounted = !reduced && !failed && inView && (mode === 'page' || held) && !lightboxOpen
  const spinning = mounted && !pageHidden

  useEffect(() => {
    const el = rootRef.current?.querySelector('model-viewer') as HTMLElement | null
    if (!el) return
    const onLoad = () => {
      applyMattePlastic(el, color)
      setShown(true)
    }
    const onError = () => setFailed(true)
    el.addEventListener('load', onLoad)
    el.addEventListener('error', onError)
    return () => {
      el.removeEventListener('load', onLoad)
      el.removeEventListener('error', onError)
    }
  }, [scriptReady, glbUrl, color, mounted])

  useEffect(() => {
    if (!mounted) return
    let cancelled = false
    const releaseDpr = retainDprCap()
    ensureModelViewer()
      .then(() => {
        if (!cancelled) setScriptReady(true)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      releaseDpr()
      setScriptReady(false)
      setShown(false)
    }
  }, [mounted])

  const closeLightbox = () => {
    setLightboxOpen(false)
    if (historyPushedRef.current) {
      historyPushedRef.current = false
      window.history.back()
    }
  }

  const openLightbox = () => {
    if (mode !== 'page' || !enableLightbox || !shown || lightboxOpen) return
    setLightboxOpen(true)
    if (!historyPushedRef.current) {
      window.history.pushState({ gulumenProductSpin: true }, '')
      historyPushedRef.current = true
    }
  }

  useEffect(() => {
    if (!lightboxOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeLightbox()
      }
    }
    const onPop = () => {
      historyPushedRef.current = false
      setLightboxOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('popstate', onPop)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', onPop)
    }
  }, [lightboxOpen])

  if (reduced || failed) return null

  const viewer = mounted && scriptReady ? (
    <model-viewer
      src={glbUrl}
      alt={alt}
      camera-orbit={PRODUCT_SPIN_CAMERA_ORBIT}
      field-of-view="35deg"
      interaction-prompt="none"
      auto-rotate-delay="0"
      shadow-intensity={PRODUCT_SPIN_SHADOW_INTENSITY}
      shadow-softness={PRODUCT_SPIN_SHADOW_SOFTNESS}
      exposure={PRODUCT_SPIN_EXPOSURE}
      environment-image={PRODUCT_SPIN_ENVIRONMENT}
      tone-mapping={PRODUCT_SPIN_TONE_MAPPING}
      rotation-per-second={`${spinRadiansPerSecond()}rad`}
      touch-action="pan-y"
      disable-zoom
      loading="eager"
      {...(spinning ? { 'auto-rotate': true as const } : {})}
      {...(mode === 'page' ? { 'camera-controls': true as const } : {})}
      style={{ width: '100%', height: '100%', background: 'transparent', opacity: shown ? 1 : 0 }}
      className={mode === 'card' ? 'pointer-events-none' : undefined}
    />
  ) : null

  const lightbox =
    lightboxOpen && portalReady && enableLightbox
      ? createPortal(
          <div
            className="fixed inset-0 z-[500] flex items-center justify-center bg-black p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t('product.spin360')}
            data-testid="product-glb-lightbox"
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              aria-label={t('buttons.close')}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
            <p className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 text-sm text-white/80">
              {t('product.view360Hint')}
            </p>
            <ProductGlbSpin
              glbUrl={glbUrl}
              color={color}
              alt={productName ? `${productName} – ${t('product.spin360')}` : alt}
              mode="page"
              enableLightbox={false}
              className="relative h-[min(85vh,52rem)] w-full max-w-5xl"
            />
          </div>,
          document.body
        )
      : null

  return (
    <div
      ref={rootRef}
      className={`${className} ${mode === 'card' ? 'pointer-events-none' : 'cursor-grab'} ${shown ? 'bg-[var(--card-bg)]' : 'bg-transparent'}`}
      data-testid="product-glb-spin"
      data-spin-mode={mode}
      data-spin-state={shown ? 'active' : mounted ? 'loading' : 'poster'}
      style={{ touchAction: 'pan-y' }}
      {...(mode === 'page' && enableLightbox
        ? {
            role: 'button' as const,
            tabIndex: 0,
            'aria-label': t('product.spin360Open'),
            onPointerDown: (e: React.PointerEvent) => {
              dragRef.current = { x: e.clientX, y: e.clientY, moved: false }
            },
            onPointerMove: (e: React.PointerEvent) => {
              const dx = e.clientX - dragRef.current.x
              const dy = e.clientY - dragRef.current.y
              if (dx * dx + dy * dy > 64) dragRef.current.moved = true
            },
            onPointerUp: () => {
              if (!dragRef.current.moved) openLightbox()
            },
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                openLightbox()
              }
            },
          }
        : mode === 'card'
          ? { 'aria-hidden': true as const }
          : {})}
    >
      {viewer}
      {lightbox}
    </div>
  )
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}
