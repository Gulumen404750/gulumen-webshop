'use client'

import { useEffect, useRef, type MutableRefObject } from 'react'
import { cdnGalleryMainUrl } from '@/lib/cdn'

function neighborIndices(length: number, index: number): number[] {
  if (length <= 0) return []
  if (length === 1) return [0]
  const prev = index <= 0 ? length - 1 : index - 1
  const next = index >= length - 1 ? 0 : index + 1
  const set = new Set<number>([0, index, prev, next])
  return [...set]
}

/**
 * Termékoldal galéria: csak szomszédos (±1) és az első kép előtöltése, natív CDN URL-lel.
 */
export function useProductGalleryPreload(images: string[], activeIndex: number) {
  const cacheRef = useRef<Map<string, Promise<void>>>(new Map())

  useEffect(() => {
    if (typeof window === 'undefined' || images.length === 0) return

    const targets = neighborIndices(images.length, activeIndex)
    for (const i of targets) {
      const raw = images[i]
      if (!raw) continue
      const url = cdnGalleryMainUrl(raw)
      if (cacheRef.current.has(url)) continue

      const promise = new Promise<void>((resolve) => {
        const img = new window.Image()
        img.decoding = 'async'
        const done = () => resolve()
        img.onload = done
        img.onerror = done
        img.src = url
      })
      cacheRef.current.set(url, promise)
    }
  }, [images, activeIndex])

  return cacheRef
}

export async function waitGalleryImageCached(
  cacheRef: MutableRefObject<Map<string, Promise<void>>>,
  imageUrl: string
): Promise<void> {
  const url = cdnGalleryMainUrl(imageUrl)
  const pending = cacheRef.current.get(url)
  if (pending) await pending.catch(() => {})
}