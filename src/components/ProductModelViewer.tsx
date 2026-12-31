'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { Expand, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { applyCspNonceToScript } from '@/lib/csp-nonce-browser'
import { PRODUCT_SPIN_CAMERA_ORBIT } from '@/lib/product-turntable'
import { arDimensionsMatch, type MeterDimensions, type VerifiedArModel, type VerifiedProductCamera } from '@/lib/product-3d-preview'
import {
  MODEL_VIEWER_FILAMENT_SWATCHES,
  applyMaterialColorToAll,
  captureOriginalBaseColors,
  restoreOriginalBaseColors,
  type ModelViewerMaterial,
} from '@/lib/product-model-viewer-colors'

const MODEL_VIEWER_SCRIPT = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.1.0/model-viewer.min.js'
const DEFAULT_FOV = '35deg'
const LOAD_TIMEOUT = 18000
let scriptReady: Promise<void> | null = null

interface ModelViewerElement extends HTMLElement {
  model?: { materials?: ModelViewerMaterial[] }
  getFieldOfView?: () => number
  jumpCameraToGoal?: () => void
  resetTurntableRotation?: () => void
  getDimensions?: () => MeterDimensions
  canActivateAR?: boolean
  activateAR?: () => void | Promise<void>
}

/** Shared, lazy script loader; failure/timeout resolves to the selected still, not a blank hero. */
function ensureModelViewer(): Promise<void> {
  if (customElements.get('model-viewer')) return Promise.resolve()
  if (scriptReady) return scriptReady
  scriptReady = new Promise<void>((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${MODEL_VIEWER_SCRIPT}"]`)
    const created = !script
    if (!script) {
      script = document.createElement('script')
      script.type = 'module'
      script.src = MODEL_VIEWER_SCRIPT
      applyCspNonceToScript(script)
    }
    let finished = false
    const cleanup = () => { clearTimeout(timeout); script?.removeEventListener('error', fail) }
    const fail = () => {
      if (finished) return
      finished = true; cleanup()
      if (created) script?.remove()
      reject(new Error('model-viewer unavailable'))
    }
    const timeout = window.setTimeout(fail, 10000)
    script.addEventListener('error', fail)
    void customElements.whenDefined('model-viewer').then(() => {
      if (finished) return
      finished = true; cleanup(); resolve()
    })
    if (created) document.head.appendChild(script)
  }).catch((err) => { scriptReady = null; throw err })
  return scriptReady
}

function setModelColor(viewer: ModelViewerElement, hex: string | undefined, originals: (string | number[] | undefined)[]): boolean {
  const materials = viewer.model?.materials
  if (!hex) { restoreOriginalBaseColors(materials, originals); return true }
  if (!materials?.length || materials.some((m) => typeof m.pbrMetallicRoughness?.setBaseColorFactor !== 'function')) return false
  // Existing library helper changes material factors only. Background and geometry are never tinted.
  return applyMaterialColorToAll(materials, hex)
}

/** Use numeric captured camera values; no guessed generic orbit for verified auto-rotation. */
function applyInitialCamera(viewer: ModelViewerElement, camera?: VerifiedProductCamera) {
  // model-viewer defaults clamp the native Studio distance to its own bounding-sphere fit.
  // Allow safe zoom on both sides of the captured distance; retain normal defaults for legacy models.
  if (camera) {
    viewer.setAttribute('min-camera-orbit', `auto auto ${camera.radiusMeters * 0.5}m`)
    viewer.setAttribute('max-camera-orbit', `auto auto ${camera.radiusMeters * 2}m`)
  } else {
    viewer.removeAttribute('min-camera-orbit'); viewer.removeAttribute('max-camera-orbit')
  }
  viewer.setAttribute('camera-orbit', camera ? `${camera.thetaDeg}deg ${camera.phiDeg}deg ${camera.radiusMeters}m` : PRODUCT_SPIN_CAMERA_ORBIT)
  viewer.setAttribute('camera-target', camera ? camera.targetMeters.map((v) => `${v}m`).join(' ') : 'auto auto auto')
  viewer.setAttribute('field-of-view', camera ? `${camera.fieldOfViewDeg}deg` : DEFAULT_FOV)
}

type Props = {
  src: string
  alt: string
  className?: string
  mode?: 'card' | 'page'
  active?: boolean
  selectedColorHex?: string
  showFilamentColorSelector?: boolean
  enableFullscreen?: boolean
  rotationPaused?: boolean
  onRotationPauseToggle?: () => void
  onModelError?: () => void
  verifiedAr?: VerifiedArModel
  verifiedCamera?: VerifiedProductCamera
  onArActionChange?: (action: (() => void) | null) => void
}

export function ProductModelViewer({ src, alt, className = '', mode = 'page', active = true, selectedColorHex, showFilamentColorSelector = true, enableFullscreen = false, rotationPaused = false, onRotationPauseToggle, onModelError, verifiedAr, verifiedCamera, onArActionChange }: Props) {
  const { t } = useLocale()
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<ModelViewerElement | null>(null)
  const originals = useRef<(string | number[] | undefined)[]>([])
  const colorRef = useRef(selectedColorHex)
  const errorRef = useRef(onModelError)
  const arRef = useRef(onArActionChange)
  const arVerifiedRef = useRef(verifiedAr)
  colorRef.current = selectedColorHex
  errorRef.current = onModelError
  arRef.current = onArActionChange
  arVerifiedRef.current = verifiedAr
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [motionAllowed, setMotionAllowed] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(true)
  const [fullscreen, setFullscreen] = useState(false)
  const [arFailed, setArFailed] = useState(false)
  const [internalSwatch, setInternalSwatch] = useState<string | undefined>()
  const filamentSelectorLocked = !!selectedColorHex
  const previewHex = selectedColorHex ?? internalSwatch

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { setReducedMotion(mq.matches); setMotionAllowed(!mq.matches && !document.hidden) }
    update()
    mq.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => { mq.removeEventListener('change', update); document.removeEventListener('visibilitychange', update) }
  }, [])

  // Deliberately only rebuild the model when its URL/mode changes; material updates preserve camera orbit.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false
    let failed = false
    let el: ModelViewerElement | undefined
    let arPoll: number | undefined
    let failTimer: number | undefined
    let frame: number | undefined
    setStatus('loading')
    setArFailed(false)
    arRef.current?.(null)
    const fail = () => {
      if (cancelled || failed) return
      failed = true
      clearTimeout(failTimer)
      clearTimeout(arPoll)
      if (frame !== undefined) cancelAnimationFrame(frame)
      el?.removeAttribute('auto-rotate')
      el?.removeAttribute('src')
      el?.remove()
      viewerRef.current = null
      setStatus('failed')
      arRef.current?.(null)
      errorRef.current?.()
    }
    const verifyAR = async () => {
      const verified = arVerifiedRef.current
      if (cancelled || failed || !el || !verified || verified.modelUrl !== src || !arDimensionsMatch(el.getDimensions?.(), verified.dimensionsMeters) || !window.isSecureContext) return
      const xr = (navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } }).xr
      if (!xr) return
      try {
        if (!await xr.isSessionSupported('immersive-ar') || cancelled || failed) return
        // The Web Component's own capability check may complete just after the browser check.
        const check = (remaining: number) => {
          if (cancelled || failed || !el) return
          if (el.canActivateAR && typeof el.activateAR === 'function') {
            arRef.current?.(() => {
              if (cancelled || failed || !el?.canActivateAR) return
              try { void Promise.resolve(el.activateAR?.()).catch(() => setArFailed(true)) }
              catch { setArFailed(true) }
            })
          } else if (remaining > 0) arPoll = window.setTimeout(() => check(remaining - 1), 100)
        }
        check(20)
      } catch { /* unsupported or permission-policy prevented capability check */ }
    }
    const onLoad = () => {
      if (cancelled || failed || !el) return
      clearTimeout(failTimer)
      originals.current = captureOriginalBaseColors(el.model?.materials)
      if (!setModelColor(el, colorRef.current, originals.current)) { fail(); return }
      // Commit the verified first camera before revealing the canvas.
      el.resetTurntableRotation?.(); el.jumpCameraToGoal?.()
      frame = requestAnimationFrame(() => {
        if (cancelled || failed) return
        setStatus('ready'); void verifyAR()
      })
    }
    const onArStatus = (event: Event) => { if ((event as CustomEvent<{ status?: string }>).detail?.status === 'failed') setArFailed(true) }
    void ensureModelViewer().then(() => {
      if (cancelled) return
      const ctor = customElements.get('model-viewer') as (CustomElementConstructor & { modelCacheSize?: number }) | undefined
      // Do not keep detached card GLBs in the component cache. Browser HTTP caching still applies.
      if (mode === 'card' && ctor && typeof ctor.modelCacheSize === 'number') ctor.modelCacheSize = 0
      el = document.createElement('model-viewer') as ModelViewerElement
      el.setAttribute('alt', alt)
      applyInitialCamera(el, verifiedCamera)
      el.setAttribute('min-field-of-view', '15deg')
      el.setAttribute('max-field-of-view', '70deg')
      el.setAttribute('interaction-prompt', 'none')
      el.setAttribute('touch-action', 'pan-y')
      el.setAttribute('auto-rotate-delay', '900')
      el.setAttribute('rotation-per-second', '20deg')
      el.setAttribute('shadow-intensity', '0.45')
      el.setAttribute('shadow-softness', '0.85')
      el.setAttribute('environment-image', 'neutral')
      el.setAttribute('exposure', '1')
      el.setAttribute('loading', 'eager')
      if (mode === 'page') el.setAttribute('camera-controls', '')
      else el.setAttribute('disable-zoom', '')
      el.style.cssText = 'height:100%;width:100%;background:transparent;'
      if (mode === 'page' && arVerifiedRef.current?.modelUrl === src) {
        el.setAttribute('ar', '')
        el.setAttribute('ar-modes', 'webxr')
        el.setAttribute('ar-scale', 'fixed')
        // Gallery owns the only user-visible activation action, which is dimension/capability gated.
        const hiddenButton = document.createElement('button')
        hiddenButton.slot = 'ar-button'; hiddenButton.hidden = true; hiddenButton.style.display = 'none'
        hiddenButton.setAttribute('aria-hidden', 'true'); hiddenButton.tabIndex = -1
        el.appendChild(hiddenButton)
        el.addEventListener('ar-status', onArStatus)
      }
      el.addEventListener('load', onLoad)
      el.addEventListener('error', fail)
      el.addEventListener('webglcontextlost', fail, true)
      container.replaceChildren(el)
      viewerRef.current = el
      el.shadowRoot?.addEventListener('webglcontextlost', fail, true)
      failTimer = window.setTimeout(fail, LOAD_TIMEOUT)
      el.setAttribute('src', src)
    }).catch(fail)
    return () => {
      cancelled = true
      clearTimeout(failTimer); clearTimeout(arPoll)
      if (frame !== undefined) cancelAnimationFrame(frame)
      arRef.current?.(null)
      if (el) {
        el.removeAttribute('auto-rotate')
        el.removeEventListener('load', onLoad); el.removeEventListener('error', fail)
        el.removeEventListener('webglcontextlost', fail, true)
        el.shadowRoot?.removeEventListener('webglcontextlost', fail, true)
        el.removeEventListener('ar-status', onArStatus)
        el.removeAttribute('src'); el.remove()
      }
      viewerRef.current = null
    }
  }, [src, mode, alt, verifiedCamera])

  useEffect(() => {
    if (status !== 'ready' || !viewerRef.current) return
    if (!setModelColor(viewerRef.current, previewHex, originals.current)) {
      viewerRef.current.removeAttribute('auto-rotate'); viewerRef.current.removeAttribute('src'); viewerRef.current.remove()
      viewerRef.current = null; setStatus('failed'); arRef.current?.(null); errorRef.current?.()
    }
  }, [previewHex, status])

  useEffect(() => {
    const el = viewerRef.current
    if (!el) return
    if (verifiedCamera && status === 'ready' && active && motionAllowed && !rotationPaused) el.setAttribute('auto-rotate', '')
    else el.removeAttribute('auto-rotate')
  }, [status, active, motionAllowed, rotationPaused, verifiedCamera])

  useEffect(() => {
    if (!fullscreen) return
    const bodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false) }
    window.addEventListener('keydown', handleKey)
    return () => { document.body.style.overflow = bodyOverflow; window.removeEventListener('keydown', handleKey) }
  }, [fullscreen])

  const zoom = useCallback((direction: number) => {
    const el = viewerRef.current
    if (!el) return
    const fov = el.getFieldOfView?.() ?? 35
    el.setAttribute('field-of-view', `${Math.min(70, Math.max(15, fov + direction * 7))}deg`)
  }, [])
  const reset = useCallback(() => {
    const el = viewerRef.current
    if (!el) return
    applyInitialCamera(el, verifiedCamera)
    el.resetTurntableRotation?.(); el.jumpCameraToGoal?.()
  }, [verifiedCamera])

  const ready = status === 'ready'
  const controlClass = 'rounded-full bg-black/65 p-2 text-white hover:bg-black/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'
  return (
    <div
      data-testid="product-model-viewer"
      data-model-mode={mode}
      data-model-state={status}
      aria-hidden={mode === 'card' || !active}
      className={`${fullscreen ? 'fixed inset-0 z-[500] bg-[var(--card-bg)]' : className} ${!active ? 'invisible pointer-events-none' : ''} ${mode === 'card' ? `pointer-events-none motion-safe:transition-opacity motion-safe:duration-300 ${ready ? 'opacity-100' : 'opacity-0'}` : ''} ${ready && active ? (mode === 'card' ? 'bg-[var(--border)]' : 'bg-[var(--card-bg)]') : 'bg-transparent'}`}
    >
      <div ref={containerRef} className={`absolute ${verifiedCamera ? 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 aspect-square w-full max-w-[100vh] max-h-full' : 'inset-0 w-full h-full'} ${ready ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} />
      {mode === 'page' && active && status === 'loading' && <span role="status" className="absolute bottom-3 left-3 right-3 z-10 rounded bg-[var(--card-bg)]/90 p-2 text-center text-xs">{t('product.loadingModel')}</span>}
      {ready && active && mode === 'page' && (
        <div className="absolute bottom-3 right-3 z-10 flex flex-wrap items-center justify-end gap-1.5">
          {verifiedCamera && !reducedMotion && onRotationPauseToggle && <button type="button" className={`${controlClass} px-3 text-xs`} onClick={onRotationPauseToggle}>{rotationPaused ? t('product.spinResume') : t('product.spinPause')}</button>}
          <button type="button" className={controlClass} aria-label={t('product.zoomIn')} onClick={() => zoom(-1)}><Plus size={18} /></button>
          <button type="button" className={controlClass} aria-label={t('product.zoomOut')} onClick={() => zoom(1)}><Minus size={18} /></button>
          <button type="button" className={controlClass} aria-label={t('product.zoomReset')} onClick={reset}><RotateCcw size={18} /></button>
          {enableFullscreen && <button type="button" className={controlClass} aria-label={fullscreen ? t('buttons.close') : t('product.fullscreen3D')} onClick={() => setFullscreen((v) => !v)}>{fullscreen ? <X size={18} /> : <Expand size={18} />}</button>}
        </div>
      )}
      {arFailed && active && <p role="status" className="absolute top-2 left-2 right-2 z-10 rounded bg-[var(--card-bg)] p-2 text-sm text-center">{t('product.arLaunchFailed')}</p>}
      {ready && active && mode === 'page' && showFilamentColorSelector && (
        <div className="absolute top-2 left-2 right-2 z-10 rounded bg-[var(--card-bg)]/90 p-2" data-testid="model-viewer-filament-colors">
          <p className="text-xs">{t('product.modelFilamentPreview')}</p>
          <div role="radiogroup" aria-label={t('product.modelFilamentPreview')} className="flex flex-wrap gap-1">
            <button type="button" role="radio" aria-checked={!previewHex} disabled={filamentSelectorLocked} onClick={() => setInternalSwatch(undefined)}>{t('product.modelFilamentReset')}</button>
            {MODEL_VIEWER_FILAMENT_SWATCHES.map((swatch) => <button key={swatch.id} type="button" role="radio" aria-checked={previewHex?.toLowerCase() === swatch.hex.toLowerCase()} disabled={filamentSelectorLocked} aria-label={swatch.name} title={swatch.name} className="w-6 h-6 rounded-full border" style={{ backgroundColor: swatch.hex }} onClick={() => setInternalSwatch(swatch.hex)} />)}
          </div>
        </div>
      )}
    </div>
  )
}
