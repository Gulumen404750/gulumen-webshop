'use client'

import { useEffect } from 'react'

/**
 * Gyökér layout hiba – teljes dokumentum-újratöltés a kezdőlapra, mert a router itt már nem megbízható.
 * A Sentry csak DSN mellett töltődik; a capture hiba nem törheti az oldalt.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN
    if (!dsn) return
    void import('@sentry/nextjs')
      .then((Sentry) => {
        Sentry.captureException(error)
      })
      .catch(() => undefined)
  }, [error])

  return (
    <html lang="hu">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
          padding: 24,
        }}
      >
        <h1 style={{ fontSize: 24, marginBottom: 8 }}>Hiba történt</h1>
        <p style={{ marginBottom: 24, textAlign: 'center', maxWidth: 420 }}>
          Az oldal nem tölthető be. Próbáld újra, vagy térj vissza a kezdőlapra.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: '12px 24px',
            background: '#111',
            color: '#fff',
            border: 0,
            borderRadius: 8,
            cursor: 'pointer',
          }}
        >
          Újrapróbálás
        </button>
        {/* A gyökér layout hibája után a kliens router nem megbízható, ezért natív navigáció kell. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" style={{ marginTop: 16 }}>
          Vissza a kezdőlapra
        </a>
      </body>
    </html>
  )
}
