/** Kliens: regisztráció / Google utáni aukciós feltételek + e-mail beállítások mentése. */
export async function applyRegistrationAuctionPreferencesClient(options: {
  acceptAuctionTerms?: boolean
  auctionEmailOutbid?: boolean
  auctionEmailEndingFavorite?: boolean
}): Promise<void> {
  if (options.acceptAuctionTerms) {
    await fetch('/api/me/auction/terms', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accept: true }),
    })
  }
  const emailPayload: { outbid?: boolean; endingFavorite?: boolean } = {}
  if (options.auctionEmailOutbid !== undefined) {
    emailPayload.outbid = options.auctionEmailOutbid === true
  }
  if (options.auctionEmailEndingFavorite !== undefined) {
    emailPayload.endingFavorite = options.auctionEmailEndingFavorite === true
  }
  if (Object.keys(emailPayload).length > 0) {
    await fetch('/api/me/auction/email-preferences', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(emailPayload),
    })
  }
}