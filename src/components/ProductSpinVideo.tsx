'use client'

import { useEffect, useRef, useState } from 'react'

type Props = {
  webmUrl: string
  mp4Url: string
  poster: string
  className?: string
}

export function ProductSpinVideo({ webmUrl, mp4Url, poster, className = '' }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [reduced, setReduced] = useState<boolean | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video || reduced) return
    video.muted = true

    const playIfVisible = () => {
      if (document.hidden) {
        video.pause()
        return
      }
      const rect = video.getBoundingClientRect()
      const onScreen = rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0
      if (onScreen) video.play().catch(() => {})
      else video.pause()
    }

    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              if (!entry.isIntersecting || document.hidden) video.pause()
              else video.play().catch(() => {})
            },
            { threshold: 0.15 }
          )

    observer?.observe(video)
    document.addEventListener('visibilitychange', playIfVisible)
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', playIfVisible)
      video.pause()
    }
  }, [reduced, webmUrl, mp4Url])

  if (reduced !== false) return null

  return (
    <video
      ref={videoRef}
      className={`${className} pointer-events-none h-full w-full bg-[var(--border)] object-contain`}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      poster={poster}
      aria-hidden
      data-testid="product-spin-video"
    >
      <source src={webmUrl} type="video/webm" />
      <source src={mp4Url} type="video/mp4" />
    </video>
  )
}
