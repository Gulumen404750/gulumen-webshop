'use client'

import { useEffect } from 'react'

/** Megnyitott modál / panel alatt a háttér ne görgessen és ne kapjon kattintást. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return
    const html = document.documentElement
    const body = document.body
    const prevHtml = html.style.overflow
    const prevBody = body.style.overflow
    const prevPad = body.style.paddingRight
    const scrollBar = window.innerWidth - html.clientWidth
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollBar > 0) body.style.paddingRight = `${scrollBar}px`
    return () => {
      html.style.overflow = prevHtml
      body.style.overflow = prevBody
      body.style.paddingRight = prevPad
    }
  }, [locked])
}