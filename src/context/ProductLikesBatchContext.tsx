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
import { likeFetchOpts } from '@/lib/like-fetch-opts'
import { MAX_LIKE_BATCH } from '@/lib/product-like-ids'
import { mergeLikesResponse, recordLike, type LikesState } from '@/lib/product-likes-merge'

type BatchValue = {
  counts: Record<string, number>
  liked: Record<string, boolean>
  pointLimitReached: boolean
  ensure: (id: string) => void
  /** Sikeres kedvelés után a szerver válasza. */
  record: (
    id: string,
    result: { likesCount?: number; liked?: boolean; pointLimitReached?: boolean }
  ) => void
}

const ProductLikesBatchContext = createContext<BatchValue | null>(null)

/**
 * Az összes látható kártya azonosítóját egy flush-ban kéri le.
 * A shop első kártyái így egy GET /api/products/likes hívást indítanak.
 */
export function ProductLikesBatchProvider({ children }: { children: ReactNode }) {
  const [{ counts, liked }, setLikes] = useState<LikesState>({ counts: {}, liked: {} })
  const [pointLimitReached, setPointLimitReached] = useState(false)
  const queueRef = useRef<string[]>([])
  const seenRef = useRef<Set<string>>(new Set())
  const scheduledRef = useRef(false)
  const inFlightChangesRef = useRef<Set<Set<string>>>(new Set())

  const flush = useCallback(() => {
    scheduledRef.current = false
    const ids = queueRef.current.splice(0, MAX_LIKE_BATCH)
    if (ids.length === 0) return
    for (const id of ids) seenRef.current.add(id)
    const changedIds = new Set<string>()
    inFlightChangesRef.current.add(changedIds)
    const params = ids.map((id) => encodeURIComponent(id)).join(',')
    fetch(`/api/products/likes?ids=${params}`, likeFetchOpts)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || typeof data.counts !== 'object' || data.counts == null) {
          for (const id of ids) seenRef.current.delete(id)
          return
        }
        setLikes((prev) => mergeLikesResponse(prev, ids, data, changedIds))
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
      .finally(() => {
        inFlightChangesRef.current.delete(changedIds)
      })
  }, [])

  const record = useCallback<BatchValue['record']>((id, result) => {
    for (const changed of inFlightChangesRef.current) changed.add(id)
    setLikes((prev) => recordLike(prev, id, result))
    if (typeof result.pointLimitReached === 'boolean') {
      setPointLimitReached(result.pointLimitReached)
    }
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
    () => ({ counts, liked, pointLimitReached, ensure, record }),
    [counts, liked, pointLimitReached, ensure, record]
  )

  return <ProductLikesBatchContext.Provider value={value}>{children}</ProductLikesBatchContext.Provider>
}

export function useProductLikesBatch(): BatchValue | null {
  return useContext(ProductLikesBatchContext)
}
