import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockPrisma = vi.hoisted(() => ({
  printQueueItem: {
    count: vi.fn(),
    createMany: vi.fn(),
  },
  order: {
    findUnique: vi.fn(),
  },
  product: {
    findMany: vi.fn(),
  },
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => true,
  prisma: mockPrisma,
}))

import { enqueueOrderForPrinting } from '@/lib/print-queue/enqueue'

describe('enqueueOrderForPrinting', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.printQueueItem.count.mockResolvedValue(0)
    mockPrisma.printQueueItem.createMany.mockResolvedValue({ count: 1 })
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'ORD-1',
      paidAt: new Date('2026-01-01T12:00:00Z'),
      createdAt: new Date('2026-01-01T11:00:00Z'),
      items: [
        {
          id: 'oi-1',
          productId: '3d-1',
          qty: 2,
          name: 'Kötöző',
          parameters: { materialName: 'PETG' },
        },
      ],
    })
    mockPrisma.product.findMany.mockResolvedValue([
      {
        id: '3d-1',
        category: '3d-kert',
        materials: ['PLA', 'PETG'],
        modelUrl: '/models/x.glb',
        estimatedPrintMinutes: 240,
        name: 'Növénykötöző',
      },
    ])
  })

  it('idempotens: meglévő sor esetén nem hoz létre újat', async () => {
    mockPrisma.printQueueItem.count.mockResolvedValue(2)
    const result = await enqueueOrderForPrinting('ORD-1')
    expect(result.created).toBe(0)
    expect(mockPrisma.printQueueItem.createMany).not.toHaveBeenCalled()
  })

  it('létrehozza a nyomtatási sor elemeit a rendelés tételeiből', async () => {
    const result = await enqueueOrderForPrinting('ORD-1')
    expect(result.created).toBe(1)
    expect(mockPrisma.printQueueItem.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skipDuplicates: true,
        data: [
          expect.objectContaining({
            orderId: 'ORD-1',
            orderItemId: 'oi-1',
            material: 'PETG',
            quantity: 2,
            estimatedPrintMinutes: 240,
          }),
        ],
      })
    )
  })
})