import { prisma, isDbConfigured } from '@/lib/prisma'
import { sendMail } from '@/lib/mail'
import { tryClaimAuctionEmailDelivery, type AuctionEmailKind } from '@/lib/auction-email-delivery'
import {
  isRegisteredVerifiedEmailUser,
  maySendAuctionTransactionalEmail,
} from '@/lib/auction-email-eligibility'
import {
  buildAuctionDeliveryReceiptEmail,
  buildAuctionEndingFavoriteEmail,
  buildAuctionOutbidEmail,
} from '@/lib/auction-email-templates'
import { resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'

async function loadUserForAuctionEmail(userId: string) {
  if (!isDbConfigured()) return null
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailVerifiedAt: true,
      auctionEmailOutbidEnabled: true,
      auctionEmailEndingFavoriteEnabled: true,
    },
  })
}

async function sendAuctionEmail(
  userId: string,
  kind: AuctionEmailKind,
  listingId: string,
  referenceKey: string,
  mail: { subject: string; html: string; text: string }
): Promise<{ sent: boolean; skipped?: string }> {
  const user = await loadUserForAuctionEmail(userId)
  if (!user || !isRegisteredVerifiedEmailUser(user)) {
    return { sent: false, skipped: 'not_verified' }
  }
  if (kind === 'outbid' && !user.auctionEmailOutbidEnabled) {
    return { sent: false, skipped: 'pref_off' }
  }
  if (kind === 'ending_favorite' && !user.auctionEmailEndingFavoriteEnabled) {
    return { sent: false, skipped: 'pref_off' }
  }
  // A kézbesítési levél tranzakciós: a licitértesítő kapcsolók nem tiltják.
  if (!maySendAuctionTransactionalEmail(user.email)) {
    return { sent: false, skipped: 'test_only_gate' }
  }

  const claimed = await tryClaimAuctionEmailDelivery({
    userId,
    kind,
    listingId,
    referenceKey,
  })
  if (!claimed) return { sent: false, skipped: 'duplicate' }

  const result = await sendMail({
    to: user.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  })
  if (!result.ok) {
    console.error('[auction-email]', kind, userId, listingId, result.error)
    return { sent: false, skipped: 'send_failed' }
  }
  return { sent: true }
}

/** Nem dob – licit útvonal ne álljon meg e-mail hiba miatt. */
export async function sendAuctionOutbidEmailAsync(input: {
  userId: string
  listingId: string
  listingTitle: string
  winningBidId: string
}): Promise<void> {
  try {
    const mail = buildAuctionOutbidEmail({
      listingTitle: input.listingTitle,
      listingId: input.listingId,
    })
    await sendAuctionEmail(
      input.userId,
      'outbid',
      input.listingId,
      input.winningBidId,
      mail
    )
  } catch (e) {
    console.error('[auction-email] outbid unexpected', e)
  }
}

export async function sendAuctionDeliveryReceiptEmail(input: {
  userId: string
  listingId: string
  listingTitle: string
  orderId: string
  deadlineLabel: string
}): Promise<{ sent: boolean; skipped?: string }> {
  const mail = buildAuctionDeliveryReceiptEmail({
    listingTitle: input.listingTitle,
    orderId: input.orderId,
    deadlineLabel: input.deadlineLabel,
    baseUrl: resolvePublicAppUrl(),
  })
  return sendAuctionEmail(
    input.userId,
    'delivery_receipt',
    input.listingId,
    `delivered:${input.orderId}`,
    mail
  )
}

export async function sendAuctionEndingFavoriteEmail(input: {
  userId: string
  listingId: string
  listingTitle: string
  endsAt: Date
}): Promise<{ sent: boolean; skipped?: string }> {
  const mail = buildAuctionEndingFavoriteEmail({
    listingTitle: input.listingTitle,
    listingId: input.listingId,
    endsAt: input.endsAt,
  })
  return sendAuctionEmail(
    input.userId,
    'ending_favorite',
    input.listingId,
    input.listingId,
    mail
  )
}