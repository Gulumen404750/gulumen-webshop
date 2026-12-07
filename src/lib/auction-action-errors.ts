const MESSAGES_HU: Record<string, string> = {
  auction_terms_required:
    'A licitáláshoz, hirdetéshez és aukciós vásárláshoz fogadd el a Gulumen Aukció feltételeit.',
}

export function auctionActionErrorBody(code: string, message?: string): {
  code: string
  error: string
  message: string
} {
  const msg = message ?? MESSAGES_HU[code] ?? code
  return { code, error: code, message: msg }
}