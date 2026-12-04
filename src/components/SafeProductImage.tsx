'use client'

import { useState } from 'react'
import Image from 'next/image'
import { PLACEHOLDER_IMAGE, resolveImageUrl } from '@/lib/cdn'

type Props = {
  src: string | null | undefined
  alt: string
  /** object-fit: cover (kártyák) vagy contain (galéria). */
  fit?: 'cover' | 'contain'
  className?: string
  /** next/image fill mód (szülő relative). */
  fill?: boolean
  width?: number
  height?: number
  sizes?: string
  priority?: boolean
  /** Ha true, mindig natív <img> (külső CDN / uploads). */
  preferNative?: boolean
  /**
   * Thumbnail / kis kép: Next.js image optimization (ne a teljes MB-os fájlt töltse).
   * CDN URL-eknél is engedélyezi az optimalizálást.
   */
  optimize?: boolean
}

/** Helyi, Gulumen-színű előnézet, amíg a lista kép be nem tölt. */
const LISTING_BLUR_DATA_URL =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#bae6fd"/></linearGradient></defs><rect width="16" height="16" fill="url(#g)"/><circle cx="6" cy="6" r="1.4" fill="#64748b"/><path d="M3 12l3.2-3.2 2 2 1.6-1.6L13 12" fill="none" stroke="#64748b" stroke-width="1"/></svg>'
  )

function isRemoteCdnUrl(url: string): boolean {
  return (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.includes('b-cdn.net') ||
    url.includes('bunnycdn.com')
  )
}

function shouldUseNativeImg(url: string, optimize?: boolean): boolean {
  if (optimize) return false
  if (!url || url === PLACEHOLDER_IMAGE) return false
  // Külső / dinamikus CDN URL → natív <img> (Next Image optimalizálás nélkül)
  if (isRemoteCdnUrl(url)) return true
  if (url.startsWith('/uploads/')) return true
  return false
}

function shouldUnoptimize(url: string, optimize?: boolean): boolean {
  // Lokális /img gyakran JPEG/WebP .png néven – az optimizer pipeline törékeny lehet.
  if (url.startsWith('/img/')) return true
  if (optimize) return false
  return (
    url.startsWith('/uploads/') ||
    url === PLACEHOLDER_IMAGE ||
    isRemoteCdnUrl(url)
  )
}

/**
 * Termékkép megjelenítő: cleanCdnUrl + hiba esetén placeholder (nincs törött ikon).
 */
export function SafeProductImage({
  src,
  alt,
  fit = 'cover',
  className = '',
  fill = true,
  width,
  height,
  sizes,
  priority,
  preferNative,
  optimize,
}: Props) {
  const resolved = resolveImageUrl(src)
  const [failed, setFailed] = useState(false)
  const displaySrc = failed ? PLACEHOLDER_IMAGE : resolved
  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover'
  const useNative =
    !optimize && (preferNative || shouldUseNativeImg(displaySrc, optimize) || failed)
  const showBlur = Boolean(optimize) && displaySrc !== PLACEHOLDER_IMAGE
  const blurProps = showBlur
    ? { placeholder: 'blur' as const, blurDataURL: LISTING_BLUR_DATA_URL }
    : {}

  if (useNative) {
    const nativeLoading = priority ? 'eager' : 'lazy'
    const nativeFetchPriority = priority ? 'high' : 'auto'
    if (fill) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={displaySrc}
          alt={alt}
          width={width ?? 800}
          height={height ?? 800}
          className={`absolute inset-0 w-full h-full max-w-full ${fitClass} ${className}`}
          referrerPolicy="no-referrer"
          loading={nativeLoading}
          fetchPriority={nativeFetchPriority}
          decoding={priority ? 'sync' : 'async'}
          onError={() => {
            if (!failed) setFailed(true)
          }}
        />
      )
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={displaySrc}
        alt={alt}
        width={width}
        height={height}
        className={`${fitClass} ${className}`}
        referrerPolicy="no-referrer"
        loading={nativeLoading}
        fetchPriority={nativeFetchPriority}
        decoding={priority ? 'sync' : 'async'}
        onError={() => {
          if (!failed) setFailed(true)
        }}
      />
    )
  }

  if (fill) {
    return (
      <Image
        src={displaySrc}
        alt={alt}
        fill
        className={`${fitClass} ${className}`}
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        unoptimized={shouldUnoptimize(displaySrc, optimize)}
        {...blurProps}
        onError={() => {
          if (!failed) setFailed(true)
        }}
      />
    )
  }

  return (
    <Image
      src={displaySrc}
      alt={alt}
      width={width ?? 800}
      height={height ?? 800}
      className={`${fitClass} ${className}`}
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : 'lazy'}
      unoptimized={shouldUnoptimize(displaySrc, optimize)}
      {...blurProps}
      onError={() => {
        if (!failed) setFailed(true)
      }}
    />
  )
}
