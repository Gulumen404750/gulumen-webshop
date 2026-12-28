'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { likeFetchOpts } from '@/hooks/useProductLikeToggle'
import { MAX_LIKE_BATCH } from '@/lib/product-like-ids'

type BatchValue = {
  counts: Record<string, number>
  liked: Record<string, boolean>
  pointLimitReached: boolean
  ensure: (id: string) => void
}

const ProductLikesBatchContext = createContext<BatchValue | null>(null)

/**
 * Az összes látható kártya azonosítóját egy flush-ban kéri le.
 * A shop első kártyái így egy GET /api/products/likes hívást indítanak.
 */
export function ProductLikesBatchProvider({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [liked, setLiked] = useState<Record<string, boolean>>({})
  const [pointLimitReached, setPointLimitReached] = useState(false)
  const queueRef = useRef<string[]>([])
  const seenRef = useRef<Set<string>>(new Set())
  const scheduledRef = useRef(false)

  const flush = useCallback(() => {
    scheduledRef.current = false
    const ids = queueRef.current.splice(0, MAX_LIKE_BATCH)
    if (ids.length === 0) return
    for (const id of ids) seenRef.current.add(id)
    const params = ids.map((id) => encodeURIComponent(id)).join(',')
    fetch(`/api/products/likes?ids=${params}`, likeFetchOpts)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || typeof data.counts !== 'object' || data.counts == null) {
          for (const id of ids) seenRef.current.delete(id)
          return
        }
        const likedIds = new Set<string>(
          Array.isArray(data.likedIds)
            ? data.likedIds.filter((id: unknown): id is string => typeof id === 'string')
            : []
        )
        const incoming = data.counts as Record<string, unknown>
        setCounts((prev) => {
          const next = { ...prev }
          for (const id of ids) {
            const raw = incoming[id]
            next[id] = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0
          }
          return next
        })
        setLiked((prev) => {
          const next = { ...prev }
          for (const id of ids) next[id] = likedIds.has(id)
          return next
        })
        if (typeof data.pointLimitReached === 'boolean') {
          setPointLimitReached(data.pointLimitReached)
        }
        if (queueRef.current.length > 0) {
          scheduledRef.current = true
          queueMicrotask(flush)
        }
      })
      .catch(() => {
        for (const id of ids) seenRef.current.delete(id)
      })
  }, [])

  const ensure = useCallback(
    (id: string) => {
      if (!id || seenRef.current.has(id) || queueRef.current.includes(id)) return
      queueRef.current.push(id)
      if (!scheduledRef.current) {
        scheduledRef.current = true
        queueMicrotask(flush)
      }
    },
    [flush]
  )

  useEffect(() => {
    return () => {
      queueRef.current = []
    }
  }, [])

  const value = useMemo(
    () => ({ counts, liked, pointLimitReached, ensure }),
    [counts, liked, pointLimitReached, ensure]
  )

  return <ProductLikesBatchContext.Provider value={value}>{children}</ProductLikesBatchContext.Provider>
}

export function useProductLikesBatch(): BatchValue | null {
  return useContext(ProductLikesBatchContext)
}
