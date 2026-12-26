import { prisma, isDbConfigured } from '@/lib/prisma'

export type AuctionInboxConversationRow = {
  id: string
  sellerProfileId: string
  buyerUserId: string
  sellerUserId: string
  updatedAt: Date
  contextListingId: string | null
  contextListingTitle: string | null
  buyerLastReadAt: Date | null
  sellerLastReadAt: Date | null
  sellerProfile: { displayName: string }
  buyer: { id: string; name: string | null }
  seller: { id: string; name: string | null }
}

export function readCursorForParticipant(
  conv: Pick<AuctionInboxConversationRow, 'buyerUserId' | 'sellerUserId' | 'buyerLastReadAt' | 'sellerLastReadAt'>,
  userId: string
): Date | null {
  if (userId === conv.buyerUserId) return conv.buyerLastReadAt
  if (userId === conv.sellerUserId) return conv.sellerLastReadAt
  return null
}

/** Olvasatlan = másik fél üzenetei a saját olvasási kurzor után. */
export function isMessageUnreadForParticipant(
  message: { senderUserId: string; createdAt: Date },
  conv: Pick<AuctionInboxConversationRow, 'buyerUserId' | 'sellerUserId' | 'buyerLastReadAt' | 'sellerLastReadAt'>,
  viewerUserId: string
): boolean {
  if (message.senderUserId === viewerUserId) return false
  const cursor = readCursorForParticipant(conv, viewerUserId)
  if (!cursor) return true
  return message.createdAt > cursor
}

export async function markAuctionConversationRead(conversationId: string, userId: string): Promise<boolean> {
  if (!isDbConfigured()) return false
  const conv = await prisma.auctionDirectConversation.findFirst({
    where: {
      id: conversationId,
      OR: [{ buyerUserId: userId }, { sellerUserId: userId }],
    },
    select: { id: true, buyerUserId: true, sellerUserId: true },
  })
  if (!conv) return false
  const now = new Date()
  if (conv.buyerUserId === userId) {
    await prisma.auctionDirectConversation.update({
      where: { id: conv.id },
      data: { buyerLastReadAt: now },
    })
  } else {
    await prisma.auctionDirectConversation.update({
      where: { id: conv.id },
      data: { sellerLastReadAt: now },
    })
  }
  return true
}

export async function countAuctionDirectUnreadTotal(userId: string): Promise<number> {
  if (!isDbConfigured()) return 0
  const convs = await prisma.auctionDirectConversation.findMany({
    where: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] },
    select: {
      id: true,
      buyerUserId: true,
      sellerUserId: true,
      buyerLastReadAt: true,
      sellerLastReadAt: true,
    },
  })
  if (convs.length === 0) return 0

  const messages = await prisma.auctionDirectMessage.findMany({
    where: {
      conversationId: { in: convs.map((c) => c.id) },
      senderUserId: { not: userId },
    },
    select: { conversationId: true, senderUserId: true, createdAt: true },
  })
  const convById = new Map(convs.map((c) => [c.id, c]))
  let total = 0
  for (const message of messages) {
    const conv = convById.get(message.conversationId)
    if (conv && isMessageUnreadForParticipant(message, conv, userId)) total += 1
  }
  return total
}

export type InboxConversationSummary = {
  id: string
  sellerProfileId: string
  buyerUserId: string
  sellerUserId: string
  counterpartyLabel: string
  lastMessageAt: string | null
  lastMessageFromMe: boolean | null
  unreadCount: number
  contextListingId: string | null
  contextListingTitle: string | null
}

export async function listAuctionInboxSummaries(userId: string): Promise<InboxConversationSummary[]> {
  if (!isDbConfigured()) return []
  const convs = await prisma.auctionDirectConversation.findMany({
    where: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] },
    orderBy: { updatedAt: 'desc' },
    include: {
      sellerProfile: { select: { displayName: true } },
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { senderUserId: true, createdAt: true },
      },
    },
  })

  const unreadRows =
    convs.length === 0
      ? []
      : await prisma.auctionDirectMessage.findMany({
          where: {
            conversationId: { in: convs.map((c) => c.id) },
            senderUserId: { not: userId },
          },
          select: { conversationId: true, senderUserId: true, createdAt: true },
        })
  const unreadByConv = new Map<string, number>()
  const convById = new Map(convs.map((c) => [c.id, c]))
  for (const message of unreadRows) {
    const conv = convById.get(message.conversationId)
    if (!conv || !isMessageUnreadForParticipant(message, conv, userId)) continue
    unreadByConv.set(message.conversationId, (unreadByConv.get(message.conversationId) ?? 0) + 1)
  }

  const rows: InboxConversationSummary[] = []
  for (const c of convs) {
    const last = c.messages[0]
    const unreadCount = unreadByConv.get(c.id) ?? 0
    const counterpartyLabel =
      userId === c.buyerUserId
        ? c.sellerProfile.displayName
        : c.buyer.name?.trim() || 'Vásárló'

    rows.push({
      id: c.id,
      sellerProfileId: c.sellerProfileId,
      buyerUserId: c.buyerUserId,
      sellerUserId: c.sellerUserId,
      counterpartyLabel,
      lastMessageAt: last ? last.createdAt.toISOString() : c.updatedAt.toISOString(),
      lastMessageFromMe: last ? last.senderUserId === userId : null,
      unreadCount,
      contextListingId: c.contextListingId,
      contextListingTitle: c.contextListingTitle,
    })
  }
  return rows
}