'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { PLACEHOLDER_IMAGE, resolveImageUrl } from '@/lib/cdn'
import { nativeImageAlreadyBroken } from '@/lib/native-image-broken'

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
  srcSet?: string
  /** Ha a src / srcset 404, erre vált (általában az eredeti Bunny fájl). */
  fallbackSrc?: string
  priority?: boolean
  /** Ha true, mindig natív <img> (külső CDN / uploads). */
  preferNative?: boolean
  /**
   * Thumbnail / kis kép: Next.js image optimization (ne a teljes MB-os fájlt töltse).
   * CDN URL-eknél is engedélyezi az optimalizálást.
   */
  optimize?: boolean
  /** Halvány háttér, amíg a kép be nem tölt. */
  placeholder?: boolean
}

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
  srcSet,
  fallbackSrc,
  priority,
  preferNative,
  optimize,
  placeholder,
}: Props) {
  const resolved = resolveImageUrl(src)
  const resolvedFallback = fallbackSrc ? resolveImageUrl(fallbackSrc) : ''
  const [failed, setFailed] = useState(false)
  const [usedFallback, setUsedFallback] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setFailed(false)
    setUsedFallback(false)
    setLoaded(false)
  }, [resolved, srcSet, resolvedFallback])

  const displaySrc = failed
    ? PLACEHOLDER_IMAGE
    : usedFallback && resolvedFallback
      ? resolvedFallback
      : resolved
  const displaySrcSet = !failed && !usedFallback ? srcSet : undefined
  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover'
  const useNative =
    Boolean(displaySrcSet) ||
    preferNative ||
    (!optimize && (shouldUseNativeImg(displaySrc, optimize) || failed))

  const imgRef = useRef<HTMLImageElement | null>(null)

  const handleError = () => {
    if (!usedFallback && resolvedFallback && resolvedFallback !== displaySrc) {
      setUsedFallback(true)
      setLoaded(false)
      return
    }
    if (!usedFallback && displaySrcSet && resolvedFallback) {
      setUsedFallback(true)
      setLoaded(false)
      return
    }
    if (!failed) setFailed(true)
  }

  // A böngésző a hidratálás előtt is hibázhat, ilyenkor az onError nem fut le.
  // Ha a kép már kész és üres, ugyanazt a tartalékot kell választani.
  useEffect(() => {
    if (!useNative || failed) return
    const recoverIfBroken = () => {
      if (nativeImageAlreadyBroken(imgRef.current)) handleError()
    }
    recoverIfBroken()
    const timer = window.setTimeout(recoverIfBroken, 0)
    return () => window.clearTimeout(timer)
  }, [useNative, resolved, srcSet, resolvedFallback, usedFallback, failed, displaySrc, displaySrcSet])

  const placeholderNode =
    placeholder && !loaded && !failed ? (
      <span
        aria-hidden
        className="absolute inset-0 bg-[var(--border)]/70 animate-pulse pointer-events-none"
      />
    ) : null

  if (useNative) {
    const nativeLoading = priority ? 'eager' : 'lazy'
    const nativeFetchPriority = priority ? 'high' : 'auto'
    if (fill) {
      return (
        <>
          {placeholderNode}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={displaySrc}
            srcSet={displaySrcSet}
            sizes={displaySrcSet ? sizes : undefined}
            alt={alt}
            width={width ?? 800}
            height={height ?? 800}
            className={`absolute inset-0 w-full h-full max-w-full ${fitClass} ${className}`}
            referrerPolicy="no-referrer"
            loading={nativeLoading}
            fetchPriority={nativeFetchPriority}
            decoding={priority ? 'sync' : 'async'}
            onLoad={() => setLoaded(true)}
            onError={handleError}
          />
        </>
      )
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imgRef}
        src={displaySrc}
        srcSet={displaySrcSet}
        sizes={displaySrcSet ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        className={`${fitClass} ${className}`}
        referrerPolicy="no-referrer"
        loading={nativeLoading}
        fetchPriority={nativeFetchPriority}
        decoding={priority ? 'sync' : 'async'}
        onLoad={() => setLoaded(true)}
        onError={handleError}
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
      onError={() => {
        if (!failed) setFailed(true)
      }}
    />
  )
}
