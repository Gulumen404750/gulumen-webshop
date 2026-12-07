import { prisma, isDbConfigured } from '@/lib/prisma'
import { createAuctionNotification } from '@/lib/auction-notifications'

export async function findAuctionConversationForUser(conversationId: string, userId: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionDirectConversation.findFirst({
    where: {
      id: conversationId,
      OR: [{ buyerUserId: userId }, { sellerUserId: userId }],
    },
  })
}

export async function getOrCreateAuctionConversation(input: {
  buyerUserId: string
  sellerProfileId: string
  contextListingId?: string | null
}) {
  const profile = await prisma.sellerProfile.findUnique({
    where: { id: input.sellerProfileId },
    select: { id: true, userId: true, suspended: true },
  })
  if (!profile || profile.suspended) return { ok: false as const, code: 'seller_not_found' }
  if (profile.userId === input.buyerUserId) {
    return { ok: false as const, code: 'self_message_forbidden' }
  }

  let contextListingTitle: string | null = null
  if (input.contextListingId?.trim()) {
    const listing = await prisma.auctionListing.findFirst({
      where: {
        id: input.contextListingId.trim(),
        sellerProfileId: profile.id,
        status: 'active',
      },
      select: { id: true, title: true },
    })
    if (listing) {
      contextListingTitle = listing.title
    }
  }

  const existing = await prisma.auctionDirectConversation.findUnique({
    where: {
      buyerUserId_sellerUserId: {
        buyerUserId: input.buyerUserId,
        sellerUserId: profile.userId,
      },
    },
  })
  if (existing) {
    if (contextListingTitle && input.contextListingId) {
      const updated = await prisma.auctionDirectConversation.update({
        where: { id: existing.id },
        data: {
          contextListingId: input.contextListingId,
          contextListingTitle,
        },
      })
      return { ok: true as const, conversation: updated }
    }
    return { ok: true as const, conversation: existing }
  }

  const conversation = await prisma.auctionDirectConversation.create({
    data: {
      buyerUserId: input.buyerUserId,
      sellerUserId: profile.userId,
      sellerProfileId: profile.id,
      contextListingId: contextListingTitle ? input.contextListingId!.trim() : null,
      contextListingTitle,
    },
  })
  return { ok: true as const, conversation }
}

export async function postAuctionDirectMessage(input: {
  conversationId: string
  senderUserId: string
  ciphertext: string
  iv: string
}) {
  const conv = await findAuctionConversationForUser(input.conversationId, input.senderUserId)
  if (!conv) return { ok: false as const, code: 'forbidden' }
  if (conv.buyerUserId !== input.senderUserId && conv.sellerUserId !== input.senderUserId) {
    return { ok: false as const, code: 'forbidden' }
  }
  if (!input.ciphertext.trim() || !input.iv.trim()) {
    return { ok: false as const, code: 'validation' }
  }
  if (input.ciphertext.length > 500_000) {
    return { ok: false as const, code: 'too_large' }
  }

  const message = await prisma.$transaction(async (tx) => {
    const row = await tx.auctionDirectMessage.create({
      data: {
        conversationId: input.conversationId,
        senderUserId: input.senderUserId,
        ciphertext: input.ciphertext,
        iv: input.iv,
      },
    })
    await tx.auctionDirectConversation.update({
      where: { id: input.conversationId },
      data: { updatedAt: new Date() },
    })
    return row
  })

  const recipientUserId =
    input.senderUserId === conv.buyerUserId ? conv.sellerUserId : conv.buyerUserId
  await createAuctionNotification({
    userId: recipientUserId,
    kind: 'direct_message',
    title: 'Új privát üzenet',
    href: `/auction/uzenetek?c=${conv.id}`,
  })

  return { ok: true as const, message }
}

export async function listMyAuctionConversations(userId: string) {
  if (!isDbConfigured()) return []
  return prisma.auctionDirectConversation.findMany({
    where: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] },
    orderBy: { updatedAt: 'desc' },
    include: {
      sellerProfile: { select: { displayName: true } },
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
    },
  })
}

export async function listAuctionConversationMessages(conversationId: string, userId: string) {
  const conv = await findAuctionConversationForUser(conversationId, userId)
  if (!conv) return null
  const { markAuctionConversationRead } = await import('@/lib/auction-direct-inbox')
  await markAuctionConversationRead(conversationId, userId)
  return prisma.auctionDirectMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
    take: 200,
    select: {
      id: true,
      senderUserId: true,
      ciphertext: true,
      iv: true,
      createdAt: true,
    },
  })
}