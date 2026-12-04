import type { CSSProperties, HTMLAttributes } from 'react'

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': HTMLAttributes<HTMLElement> & {
        src?: string
        alt?: string
        'camera-controls'?: boolean
        'auto-rotate'?: boolean
        'auto-rotate-delay'?: string | number
        'touch-action'?: string
        'shadow-intensity'?: string | number
        'shadow-softness'?: string | number
        exposure?: string | number
        'tone-mapping'?: string
        'environment-image'?: string
        'camera-orbit'?: string
        'field-of-view'?: string
        'interaction-prompt'?: string
        'rotation-per-second'?: string | number
        'disable-zoom'?: boolean
        loading?: 'lazy' | 'eager'
        style?: CSSProperties
      }
    }
  }
}
