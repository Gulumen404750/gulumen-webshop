export const AUCTION_INBOX_REFRESH_EVENT = 'gulumen-auction-inbox-refresh'

export function notifyAuctionInboxRefresh() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(AUCTION_INBOX_REFRESH_EVENT))
}