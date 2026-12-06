import { LIFETIME_SAVINGS_STATUSES } from '@/lib/lifetime-savings'

/** Csak automatizált e2e tesztfiókok – valódi e-mail domainek soha. */
export const E2E_TEST_ORDER_EMAIL_RE = /^e2e-[a-z0-9-]+@test\.local$/i

export function isPaidLikeOrderStatus(status: string | null | undefined): boolean {
  return (LIFETIME_SAVINGS_STATUSES as readonly string[]).includes(String(status ?? ''))
}

export function isExcludedTestOrderEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return E2E_TEST_ORDER_EMAIL_RE.test(email.trim())
}

/** Bevételszámítás: kifizetett, nem törölt flow, nem e2e teszt. */
export function isRevenueEligibleShopOrder(order: {
  status?: string | null
  customerEmail?: string | null
}): boolean {
  if (!isPaidLikeOrderStatus(order.status)) return false
  if (isExcludedTestOrderEmail(order.customerEmail)) return false
  return true
}