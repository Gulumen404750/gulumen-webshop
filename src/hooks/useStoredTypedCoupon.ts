'use client'

import { useCallback, useEffect, useState } from 'react'
import { readTypedCoupon, type StoredTypedCoupon } from '@/lib/typed-coupon-storage'

/**
 * localStorage kupon – frissül kosár tételek / tároló változás után (qty +/-, restore link).
 */
export function useStoredTypedCoupon(refreshKey: unknown = 0): StoredTypedCoupon | null {
  const [typed, setTyped] = useState<StoredTypedCoupon | null>(null)

  const refresh = useCallback(() => {
    setTyped(readTypedCoupon())
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh, refreshKey])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'gulumen.typedCouponCode' || e.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refresh])

  return typed
}