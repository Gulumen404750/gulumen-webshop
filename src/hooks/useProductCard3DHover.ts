'use client'

import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react'
import type { PointerEvent } from 'react'

let hovered: string | null = null
const listeners = new Set<() => void>()
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
function noSubscribe() { return () => {} }
function setHovered(id: string | null) {
  if (hovered === id) return
  hovered = id
  listeners.forEach((listener) => listener())
}

/** At most one hover preview, mouse/fine pointer only. A quick pass never starts a GLB load. */
export function useProductCard3DHover(enabled: boolean) {
  const id = useId()
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  const active = useSyncExternalStore(enabled ? subscribe : noSubscribe, () => hovered === id, () => false)
  const stop = useCallback(() => {
    if (pending.current) { clearTimeout(pending.current); pending.current = null }
    if (hovered === id) setHovered(null)
  }, [id])
  const start = useCallback((event: PointerEvent) => {
    if (!enabled || event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    stop()
    // Any other card's 3D must be released as soon as the pointer moves here.
    if (hovered !== null) setHovered(null)
    pending.current = setTimeout(() => { pending.current = null; setHovered(id) }, 140)
  }, [enabled, id, stop])
  useEffect(() => {
    if (!enabled) { stop(); return }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onPreference = () => { if (preference.matches) stop() }
    const onVisibility = () => { if (document.hidden) stop() }
    preference.addEventListener('change', onPreference)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', stop)
    return () => {
      stop()
      preference.removeEventListener('change', onPreference)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', stop)
    }
  }, [enabled, stop])
  return { active: enabled && active, start, stop }
}
