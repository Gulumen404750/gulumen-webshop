'use client'

import Image from 'next/image'
import { useState } from 'react'

type Props = {
  size?: number
  className?: string
  priority?: boolean
}

const PRIMARY = '/img/logo.png'
const FALLBACK = '/icon.png'

export function GulumenLogo({ size = 40, className = '', priority }: Props) {
  const [src, setSrc] = useState(PRIMARY)
  return (
    <Image
      src={src}
      alt="Gulumen"
      width={size}
      height={size}
      priority={priority}
      className={`object-cover rounded-full ${className}`}
      unoptimized
      onError={() => {
        if (src !== FALLBACK) setSrc(FALLBACK)
      }}
    />
  )
}