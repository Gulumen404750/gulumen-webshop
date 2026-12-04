import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireAdminPermission = vi.fn()
const authorizePrintQueueRequest = vi.fn()
const mockPrisma = vi.hoisted(() => ({
  printQueueItem: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
}))

vi.mock('@/lib/admin-auth', () => ({
  requireAdminPermission: (...args: unknown[]) => requireAdminPermission(...args),
}))

vi.mock('@/lib/print-queue/auth', () => ({
  authorizePrintQueueRequest: (...args: unknown[]) => authorizePrintQueueRequest(...args),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => true,
  prisma: mockPrisma,
}))

import { GET } from '@/app/api/admin/print-queue/route'
import { PATCH } from '@/app/api/admin/print-queue/[id]/route'

const sampleRow = {
  id: 'pq-1',
  orderId: 'ORD-1',
  productId: 'p1',
  orderItemId: 'oi-1',
  productName: 'Teszt termék',
  category: '3d-kert',
  material: 'PETG',
  color: null,
  quantity: 1,
  status: 'assigned',
  assignedPrinter: 'P1S-1',
  assignedBot: '3D nyomtatók',
  estimatedPrintMinutes: 120,
  orderedAt: new Date('2026-01-01T10:00:00Z'),
  startedAt: null,
  completedAt: null,
  priority: 0,
  notes: null,
  createdAt: new Date('2026-01-01T10:00:00Z'),
  updatedAt: new Date('2026-01-01T10:00:00Z'),
}

describe('GET /api/admin/print-queue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authorizePrintQueueRequest.mockResolvedValue({ ok: true, via: 'admin' })
    mockPrisma.printQueueItem.findMany.mockResolvedValue([sampleRow])
  })

  it('admin auth esetén visszaadja a csoportosított listát', async () => {
    const res = await GET(new Request('http://localhost/api/admin/print-queue'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.summary.total).toBe(1)
    expect(body.groups).toHaveLength(1)
    expect(authorizePrintQueueRequest).toHaveBeenCalled()
  })

  it('print-bot token esetén is elérhető', async () => {
    authorizePrintQueueRequest.mockResolvedValueOnce({ ok: true, via: 'print_bot' })

    const res = await GET(
      new Request('http://localhost/api/admin/print-queue', {
        headers: { 'x-print-bot-token': 'secret-token' },
      })
    )
    expect(res.status).toBe(200)
    expect(authorizePrintQueueRequest).toHaveBeenCalled()
  })
})

describe('PATCH /api/admin/print-queue/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authorizePrintQueueRequest.mockResolvedValue({ ok: true, via: 'print_bot' })
    mockPrisma.printQueueItem.findUnique.mockResolvedValue(sampleRow)
  })

  it('printing állapotnál beállítja a startedAt-ot', async () => {
    const startedAt = new Date('2026-01-02T12:00:00Z')
    mockPrisma.printQueueItem.update.mockResolvedValue({
      ...sampleRow,
      status: 'printing',
      startedAt,
    })

    const res = await PATCH(
      new Request('http://localhost/api/admin/print-queue/pq-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'printing' }),
      }),
      { params: Promise.resolve({ id: 'pq-1' }) }
    )
    expect(res.status).toBe(200)
    const updateArg = mockPrisma.printQueueItem.update.mock.calls[0][0]
    expect(updateArg.data.status).toBe('printing')
    expect(updateArg.data.startedAt).toBeInstanceOf(Date)

    const body = await res.json()
    expect(body.item.status).toBe('printing')
    expect(body.item.startedAt).toBeTruthy()
  })

  it('done állapotnál beállítja a completedAt-ot', async () => {
    const completedAt = new Date('2026-01-02T14:00:00Z')
    mockPrisma.printQueueItem.update.mockResolvedValue({
      ...sampleRow,
      status: 'done',
      startedAt: new Date('2026-01-02T12:00:00Z'),
      completedAt,
    })

    const res = await PATCH(
      new Request('http://localhost/api/admin/print-queue/pq-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' }),
      }),
      { params: Promise.resolve({ id: 'pq-1' }) }
    )
    expect(res.status).toBe(200)
    const updateArg = mockPrisma.printQueueItem.update.mock.calls[0][0]
    expect(updateArg.data.status).toBe('done')
    expect(updateArg.data.completedAt).toBeInstanceOf(Date)
  })
})