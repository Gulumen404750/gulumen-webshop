type Props = {
  /** Accessibility label and tooltip (locale-specific). */
  label: string
  className?: string
  size?: number
}

/**
 * Purple star with gold checkmark – non-CC0 products where the designer must be credited.
 */
export function CreatorAttributionBadge({ label, className = '', size = 28 }: Props) {
  return (
    <span
      className={`inline-flex shrink-0 drop-shadow-sm pointer-events-none ${className}`}
      role="img"
      aria-label={label}
      title={label}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <path
          d="M16 3.2l3.48 7.05 7.78 1.13-5.63 5.49 1.33 7.75L16 21.4l-6.96 3.66 1.33-7.75-5.63-5.49 7.78-1.13L16 3.2z"
          fill="#7C3AED"
          stroke="#5B21B6"
          strokeWidth="0.75"
        />
        <path
          d="M11.5 16.2l3 3 6.5-7"
          stroke="#EAB308"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}