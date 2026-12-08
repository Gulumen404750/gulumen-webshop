/**
 * Aukciós átvétel és eladói továbbítás.
 * A vevő fizetése a platformon marad (separate charge). Az eladónak csak kézbesítés után mehet teszt-transfer.
 * Éles kulccsal és éles jóváhagyás nélkül pénz nem mozog.
 */

export const DEFAULT_RECEIPT_CONFIRM_DAYS = 3

export const RECEIPT_PAYOUT_CONFIRM = {
  title: 'Átvétel és kifizetés megerősítése',
  body: 'Csak akkor erősítsd meg, ha megkaptad és ellenőrizted a terméket. A megerősítéssel elindítod az eladó kifizetését. Ha gond van a termékkel, válaszd a Mégse gombot, majd jelentsd a problémát.',
  confirm: 'Megerősítem, az áru rendben van',
  cancel: 'Mégse',
} as const

/** A vevőnek szóló állapot. „Kifizetve” csak banki visszaigazolás után lenne, az még nincs. */
export function sellerPayoutBuyerNotice(status: string | null | undefined): string | null {
  if (status === 'on_stripe_balance') {
    return 'Az összeg az eladó Stripe-egyenlegén van, a bankszámlájára még nem érkezett meg.'
  }
  if (status === 'released_simulated') {
    return 'Az eladói kifizetés próbaként rögzítve. Stripe-egyenlegre nem került.'
  }
  if (status === 'held') return 'Az eladói kifizetés áll.'
  if (status === 'live_unwired') return 'Éles továbbítás nincs engedélyezve.'
  return null
}

export function sellerPayoutLabel(input: { payoutStatus: string | null | undefined; buyerPaid: boolean }): string {
  const notice = sellerPayoutBuyerNotice(input.payoutStatus)
  if (notice) return notice
  if (input.buyerPaid) return 'Az eladói kifizetés még várakozik.'
  return 'Az eladói kifizetés még nem esedékes.'
}

export const OPEN_DISPUTE_STATUSES = ['open', 'in_review'] as const

export type ReceiptDecision = 'accepted' | 'problem' | 'auto_accepted'
export type PayoutStatus = 'not_due' | 'held' | 'released_simulated' | 'on_stripe_balance' | 'live_unwired'
export type SellerTransferMode = 'simulated' | 'test' | 'live_blocked'

export type ReceiptOrderSnapshot = {
  id: string
  status: string
  deliveredAt: Date | null
  receiptDecision: string | null
  payoutStatus: string
  payoutReference: string | null
  chargebackAt?: Date | null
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

/** A „Saját vásárlásaim” alatti konkrét rendelés adatlapja. Döntést nem tartalmaz. */
export function auctionOrderPagePath(orderId: string): string {
  return `/profil/aukcio/vasarlas/${encodeURIComponent(orderId)}`
}

/** Bejelentkezés után ugyanerre az adatlapra tér vissza. */
export function auctionOrderLoginPath(orderId: string): string {
  const next = auctionOrderPagePath(orderId)
  return `/profil?login=1&next=${encodeURIComponent(next)}`
}

/** Az e-mail csak a rendelés adatlapjára visz, döntés nélkül. */
export function auctionOrderPageUrl(orderId: string, baseUrl: string): string {
  const base = baseUrl.replace(/\/$/, '')
  return `${base}${auctionOrderPagePath(orderId)}`
}

export function auctionOrderReceiptStatus(order: {
  status: string
  deliveredAt: Date | null
  receiptDecision: string | null
}): string {
  if (order.status === 'pending_payment') return 'Fizetésre vár'
  if (order.status === 'refunded') return 'Visszatérítve'
  if (order.status === 'cancelled') return 'Törölve'
  if (order.deliveredAt && !order.receiptDecision) return 'Kézbesítve, átvételi megerősítésre vár'
  if (order.receiptDecision === 'problem') return 'Probléma jelezve, kifizetés áll'
  if (order.receiptDecision === 'accepted') return 'Átvétel megerősítve'
  if (order.receiptDecision === 'auto_accepted') return 'Határidő lejárt, rendelés lezárva'
  if (order.status === 'paid') return 'Fizetve, kézbesítésre vár'
  return order.status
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

/** Az eladónak járó összeg: tétel ára mínusz eladói díj. A vevői díj a platformon marad. */
export function sellerTransferAmountHuf(finalPriceHuf: number, sellerFeeHuf: number): number {
  const net = Math.floor(finalPriceHuf) - Math.floor(sellerFeeHuf)
  return net > 0 ? net : 0
}

/**
 * Tesztkulcs és külön flag kell a Stripe transferhez. Éles kulcs mindig tiltott.
 * A flag nélkül csak nyilvántartás készül, API-hívás nincs.
 */
export function sellerTransferMode(input: {
  secretKey: string | null | undefined
  transferTestEnabled: boolean
  destinationAccountId: string | null | undefined
}): SellerTransferMode {
  const key = (input.secretKey ?? '').trim()
  if (key.startsWith('sk_live_')) return 'live_blocked'
  if (
    input.transferTestEnabled &&
    key.startsWith('sk_test_') &&
    (input.destinationAccountId ?? '').trim().startsWith('acct_')
  ) {
    return 'test'
  }
  return 'simulated'
}

/** A checkout session nem vihet destination transfer mezőt. */
export function auctionSeparateChargeIntentData(orderId: string): {
  metadata: { auctionOrderId: string; flow: 'separate_charges_and_transfers' }
} {
  return {
    metadata: { auctionOrderId: orderId, flow: 'separate_charges_and_transfers' },
  }
}

export function decideSellerPayout(input: {
  order: ReceiptOrderSnapshot
  openDispute: boolean
  transferMode: SellerTransferMode
}): PayoutDecision {
  const { order, openDispute, transferMode } = input
  if (
    order.payoutStatus === 'released_simulated' ||
    order.payoutStatus === 'on_stripe_balance' ||
    order.payoutStatus === 'live_unwired'
  ) {
    return {
      status: order.payoutStatus,
      reference: order.payoutReference,
      liveMoneyMoved: false,
      reason: 'already_recorded',
    }
  }
  if (order.status === 'refunded' || order.status === 'cancelled' || order.chargebackAt) {
    return { status: 'held', reference: null, liveMoneyMoved: false, reason: 'refund_or_chargeback' }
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
  if (transferMode === 'live_blocked') {
    return { status: 'live_unwired', reference: null, liveMoneyMoved: false, reason: 'live_key_blocked' }
  }
  if (transferMode === 'test') {
    return {
      status: 'on_stripe_balance',
      reference: null,
      liveMoneyMoved: false,
      reason: 'on_connected_balance_not_bank',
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
