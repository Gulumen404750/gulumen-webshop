/**
 * Mikor jár túllicitálás értesítés (web + opcionális e-mail).
 * Nincs értesítés, ha a robot/proxy visszaszerezte a vezetést (high bidder nem változik).
 */
export function shouldNotifyPreviousLeaderOutbid(params: {
  previousHighBidderId: string | null
  newHighBidderId: string | null
  triggeringBidderUserId: string
}): boolean {
  return Boolean(
    params.previousHighBidderId &&
      params.newHighBidderId &&
      params.previousHighBidderId !== params.newHighBidderId &&
      params.previousHighBidderId !== params.triggeringBidderUserId
  )
}