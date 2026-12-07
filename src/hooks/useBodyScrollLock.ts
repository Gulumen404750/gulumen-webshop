'use client'

import { useEffect } from 'react'
import { acquireBodyScrollLock, releaseBodyScrollLock } from '@/lib/body-scroll-lock'

/** Megnyitott modál / panel alatt a háttér ne görgessen. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return
    acquireBodyScrollLock()
    return () => {
      releaseBodyScrollLock()
    }
  }, [locked])
}