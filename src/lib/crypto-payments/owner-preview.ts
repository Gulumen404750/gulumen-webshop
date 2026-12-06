import type { SessionUser } from '@/lib/auth'
import { isAuctionPreviewEmail } from '@/lib/auction-access'

/** Tulajdonosi / staff előnézet – ugyanaz az e-mail allowlist, mint az aukció staff preview-nál. */
export function isCryptoOwnerPreviewSession(user: SessionUser | null | undefined): boolean {
  return isAuctionPreviewEmail(user?.email ?? null)
}