import { describe, expect, it } from 'vitest'
import { groupPrintQueueItems, sortPrintQueueItems } from '@/lib/print-queue/group'
import type { PrintQueueItemRecord } from '@/lib/print-queue/types'

function row(partial: Partial<PrintQueueItemRecord> & Pick<PrintQueueItemRecord, 'id'>): PrintQueueItemRecord {
  const orderedAt = partial.orderedAt ?? new Date('2026-01-01T10:00:00Z')
  return {
    orderId: 'O1',
    productId: 'p1',
    orderItemId: 'oi1',
    productName: 'Teszt',
    category: '3d-kert',
    material: 'PETG',
    color: null,
    quantity: 1,
    status: 'queued',
    assignedPrinter: null,
    assignedBot: null,
    estimatedPrintMinutes: 120,
    orderedAt,
    startedAt: null,
    completedAt: null,
    priority: 0,
    notes: null,
    createdAt: orderedAt,
    updatedAt: orderedAt,
    ...partial,
  }
}

describe('sortPrintQueueItems', () => {
  it('rendez prioritás szerint csökkenő, majd orderedAt szerint növekvő', () => {
    const items = [
      row({ id: 'b', priority: 0, orderedAt: new Date('2026-01-02T10:00:00Z') }),
      row({ id: 'a', priority: 1, orderedAt: new Date('2026-01-03T10:00:00Z') }),
      row({ id: 'c', priority: 0, orderedAt: new Date('2026-01-01T10:00:00Z') }),
    ]
    const sorted = sortPrintQueueItems(items)
    expect(sorted.map((i) => i.id)).toEqual(['a', 'c', 'b'])
  })
})

describe('groupPrintQueueItems', () => {
  it('kategória és anyag szerint csoportosít', () => {
    const items = [
      row({ id: '1', category: '3d-konyha', material: 'PLA' }),
      row({ id: '2', category: '3d-kert', material: 'PETG' }),
      row({ id: '3', category: '3d-kert', material: 'PETG', orderedAt: new Date('2026-01-02T10:00:00Z') }),
    ]
    const { groups } = groupPrintQueueItems(items, Date.parse('2026-01-03T10:00:00Z'))
    expect(groups).toHaveLength(2)
    const kert = groups.find((g) => g.category === '3d-kert')
    expect(kert?.items).toHaveLength(2)
    expect(kert?.material).toBe('PETG')
  })

  it('jelöli a késésben lévő várakozókat', () => {
    const items = [
      row({
        id: 'late',
        orderedAt: new Date('2026-01-01T08:00:00Z'),
        status: 'queued',
      }),
    ]
    const { flat } = groupPrintQueueItems(items, Date.parse('2026-01-01T10:30:00Z'))
    expect(flat[0].elapsedSinceOrderMinutes).toBe(150)
    expect(flat[0].isDelayed).toBe(true)
  })
})