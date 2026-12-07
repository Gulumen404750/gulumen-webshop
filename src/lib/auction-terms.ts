import { prisma, isDbConfigured } from '@/lib/prisma'

/** Aktuális Gulumen Aukció feltételek verziója – növelés újraelfogadást kérhet. */
export const AUCTION_TERMS_VERSION = '2026-12-07'

export const AUCTION_TERMS_PATH = '/auction/feltetelek'

export type AuctionTermsUserSnapshot = {
  auctionTermsAcceptedAt: Date | null
  auctionTermsVersion: string | null
}

export function isAuctionTermsAcceptanceCurrent(snapshot: AuctionTermsUserSnapshot): boolean {
  return (
    snapshot.auctionTermsAcceptedAt != null &&
    snapshot.auctionTermsVersion === AUCTION_TERMS_VERSION
  )
}

export async function getAuctionTermsAcceptanceForUser(
  userId: string
): Promise<AuctionTermsUserSnapshot & { accepted: boolean }> {
  if (!isDbConfigured()) {
    return {
      auctionTermsAcceptedAt: null,
      auctionTermsVersion: null,
      accepted: false,
    }
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { auctionTermsAcceptedAt: true, auctionTermsVersion: true },
  })
  const snapshot: AuctionTermsUserSnapshot = {
    auctionTermsAcceptedAt: user?.auctionTermsAcceptedAt ?? null,
    auctionTermsVersion: user?.auctionTermsVersion ?? null,
  }
  return { ...snapshot, accepted: isAuctionTermsAcceptanceCurrent(snapshot) }
}

export async function userHasAcceptedAuctionTerms(userId: string): Promise<boolean> {
  const row = await getAuctionTermsAcceptanceForUser(userId)
  return row.accepted
}

export async function recordAuctionTermsAcceptance(userId: string): Promise<{
  acceptedAt: Date
  version: string
}> {
  const acceptedAt = new Date()
  if (isDbConfigured()) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        auctionTermsAcceptedAt: acceptedAt,
        auctionTermsVersion: AUCTION_TERMS_VERSION,
      },
    })
  }
  return { acceptedAt, version: AUCTION_TERMS_VERSION }
}