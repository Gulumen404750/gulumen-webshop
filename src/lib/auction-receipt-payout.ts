/**
 * Aukciós átvétel és eladói kifizetés döntései.
 * Valódi pénzmozgás nincs: a Stripe Connect azonnali destination charge nem tartja vissza a pénzt,
 * a késleltetett utalás nincs bekötve. AUCTION_SELLER_PAYOUT_LIVE sem indít utalást.
 */

export const DEFAULT_RECEIPT_CONFIRM_DAYS = 3
export const OPEN_DISPUTE_STATUSES = ['open', 'in_review'] as const

export type ReceiptDecision = 'accepted' | 'problem' | 'auto_accepted'
export type PayoutStatus = 'not_due' | 'held' | 'released_simulated' | 'live_unwired'

export type ReceiptOrderSnapshot = {
  id: string
  status: string
  deliveredAt: Date | null
  receiptDecision: string | null
  payoutStatus: string
  payoutReference: string | null
}

export function parseReceiptConfirmDays(raw: string | null | undefined): number {
  const text = (raw ?? '').trim()
  if (!text) return DEFAULT_RECEIPT_CONFIRM_DAYS
  const n = Number(text)
  if (!Number.isFinite(n)) return DEFAULT_RECEIPT_CONFIRM_DAYS
  return Math.min(30, Math.max(1, Math.floor(n)))
}

export function receiptDeadlineAt(deliveredAt: Date, days: number): Date {
  return new Date(deliveredAt.getTime() + parseReceiptConfirmDays(String(days)) * 24 * 60 * 60 * 1000)
}

export function formatReceiptDeadline(date: Date): string {
  const label = new Intl.DateTimeFormat('hu-HU', {
    timeZone: 'Europe/Budapest',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date)
  return `${label} (Európa/Budapest)`
}

export function isOpenDisputeStatus(status: string | null | undefined): boolean {
  return OPEN_DISPUTE_STATUSES.includes((status ?? '') as (typeof OPEN_DISPUTE_STATUSES)[number])
}

/** Az e-mail csak a bejelentkezett rendelési oldalra visz, döntés nélkül. */
export function auctionOrderPageUrl(orderId: string, baseUrl: string): string {
  const base = baseUrl.replace(/\/$/, '')
  const url = new URL('/profil/aukcio/vasarlas', `${base}/`)
  url.searchParams.set('order', orderId)
  return url.toString()
}

export function canRecordVerifiedDelivery(order: ReceiptOrderSnapshot): boolean {
  return order.status === 'paid' && order.deliveredAt == null
}

export function canBuyerDecideReceipt(order: ReceiptOrderSnapshot): boolean {
  return order.status === 'paid' && order.deliveredAt != null && order.receiptDecision == null
}

export type PayoutDecision = {
  status: PayoutStatus
  reference: string | null
  /** Mindig hamis, amíg a késleltetett Stripe-utalás nincs külön jóváhagyva és bekötve. */
  liveMoneyMoved: false
  reason: string
}

export function decideSellerPayout(input: {
  order: ReceiptOrderSnapshot
  openDispute: boolean
  livePayoutRequested: boolean
}): PayoutDecision {
  const { order, openDispute, livePayoutRequested } = input
  if (order.payoutStatus === 'released_simulated' || order.payoutStatus === 'live_unwired') {
    return {
      status: order.payoutStatus,
      reference: order.payoutReference,
      liveMoneyMoved: false,
      reason: 'already_recorded',
    }
  }
  if (order.status !== 'paid' || !order.deliveredAt) {
    return { status: 'not_due', reference: null, liveMoneyMoved: false, reason: 'not_delivered_or_unpaid' }
  }
  if (order.receiptDecision === 'problem' || openDispute) {
    return { status: 'held', reference: null, liveMoneyMoved: false, reason: 'problem_or_dispute' }
  }
  if (order.receiptDecision !== 'accepted' && order.receiptDecision !== 'auto_accepted') {
    return { status: 'not_due', reference: null, liveMoneyMoved: false, reason: 'awaiting_buyer' }
  }
  if (livePayoutRequested) {
    return {
      status: 'live_unwired',
      reference: null,
      liveMoneyMoved: false,
      reason: 'stripe_delayed_transfer_not_connected',
    }
  }
  return {
    status: 'released_simulated',
    reference: `sim:${order.id}`,
    liveMoneyMoved: false,
    reason: 'simulated',
  }
}

export function shouldAutoCloseReceipt(input: {
  order: ReceiptOrderSnapshot
  deadlineAt: Date | null
  now: Date
  openDispute: boolean
}): boolean {
  const { order, deadlineAt, now, openDispute } = input
  if (!order.deliveredAt || !deadlineAt) return false
  if (order.receiptDecision) return false
  if (order.status !== 'paid') return false
  if (openDispute) return false
  return deadlineAt.getTime() <= now.getTime()
}
