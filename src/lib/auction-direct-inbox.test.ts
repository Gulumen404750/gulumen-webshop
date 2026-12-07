import { describe, expect, it } from 'vitest'
import { isMessageUnreadForParticipant, readCursorForParticipant } from '@/lib/auction-direct-inbox'

const conv = {
  buyerUserId: 'buyer',
  sellerUserId: 'seller',
  buyerLastReadAt: new Date('2026-01-02T12:00:00Z'),
  sellerLastReadAt: new Date('2026-01-02T12:00:00Z'),
}

describe('auction-direct-inbox', () => {
  it('readCursorForParticipant picks side', () => {
    expect(readCursorForParticipant(conv, 'buyer')?.toISOString()).toBe('2026-01-02T12:00:00.000Z')
    expect(readCursorForParticipant(conv, 'seller')?.toISOString()).toBe('2026-01-02T12:00:00.000Z')
    expect(readCursorForParticipant(conv, 'other')).toBeNull()
  })

  it('own messages are never unread', () => {
    expect(
      isMessageUnreadForParticipant(
        { senderUserId: 'buyer', createdAt: new Date('2026-01-03T12:00:00Z') },
        conv,
        'buyer'
      )
    ).toBe(false)
  })

  it('peer messages after cursor are unread', () => {
    expect(
      isMessageUnreadForParticipant(
        { senderUserId: 'seller', createdAt: new Date('2026-01-03T12:00:00Z') },
        conv,
        'buyer'
      )
    ).toBe(true)
    expect(
      isMessageUnreadForParticipant(
        { senderUserId: 'seller', createdAt: new Date('2026-01-01T12:00:00Z') },
        conv,
        'buyer'
      )
    ).toBe(false)
  })

  it('null cursor treats peer messages as unread', () => {
    const fresh = { ...conv, buyerLastReadAt: null }
    expect(
      isMessageUnreadForParticipant(
        { senderUserId: 'seller', createdAt: new Date('2020-01-01T12:00:00Z') },
        fresh,
        'buyer'
      )
    ).toBe(true)
  })
})