import { beforeEach, describe, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ load: vi.fn(), orders: vi.fn(), provider: vi.fn(), claim: vi.fn(), shipping: vi.fn(), reserve: vi.fn() }))
vi.mock('@/lib/data', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/data')>(), getProductsByIdsAsync: mock.load }))
vi.mock('@/lib/orders', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/orders')>(), createCheckoutOrders: mock.orders }))
vi.mock('@/lib/payment-provider', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/payment-provider')>(), getPaymentProvider: mock.provider }))
vi.mock('@/lib/gamification/gift-point-codes', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/gamification/gift-point-codes')>(), claimGiftPointCode: mock.claim }))
vi.mock('@/lib/reservations', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/reservations')>(), reserveSourcingSlots: mock.reserve }))
vi.mock('@/lib/shipping/free-shipping-settings-db', () => ({ getFreeShippingRulesFromDb: mock.shipping }))
vi.mock('@/lib/auth', () => ({ getSession: vi.fn(async () => null), resolveSessionUserId: vi.fn(async () => null) }))
vi.mock('@/lib/rate-limit', () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/lib/idempotency', () => ({ getIdempotencyKey: vi.fn(() => 'key'), getIdempotentResponse: vi.fn(async () => null), setIdempotentResponse: vi.fn(), bindIdempotencyOwner: vi.fn(() => 'owner'), scopedIdempotencyKey: vi.fn(() => 'scoped'), claimIdempotencyLock: vi.fn(async () => true) }))
import { POST } from './route'
const request = (items: { productId: string; qty: number }[]) => new Request('http://localhost/api/checkout', {
  method: 'POST', headers: { 'Idempotency-Key': 'key', 'Content-Type': 'application/json' },
  body: JSON.stringify({ items, couponCode: 'test-gift', customer: {
    email: 'buyer@example.invalid', name: 'Test Buyer', phone: '+3612345678',
    shipping: { postalCode: '1000', city: 'Budapest', street: 'Test street', houseNumber: '1' },
  } }),
})

describe('POST /api/checkout stale-cart product validation', () => {
  beforeEach(() => { vi.clearAllMocks() })
  it.each([{ label: 'deleted', products: [] }, { label: 'inactive', products: [{ id: 'removed', active: false, stock: -1 }] }, { label: 'archived', products: [{ id: 'removed', archived: true, stock: 10 }] }])('blocks $label products before rewards, order or payment creation', async ({ products }) => {
    mock.load.mockResolvedValue([{ id: 'valid', active: true, stock: -1 }, ...products])
    const response = await POST(request([{ productId: 'valid', qty: 1 }, { productId: 'removed', qty: 1 }]))
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: 'product_unavailable', productIds: ['removed'] })
    expect(mock.orders).not.toHaveBeenCalled()
    expect(mock.provider).not.toHaveBeenCalled()
    expect(mock.claim).not.toHaveBeenCalled()
    expect(mock.reserve).not.toHaveBeenCalled()
    expect(mock.shipping).not.toHaveBeenCalled()
  })
  it('fails closed on DB error without payment or cart-deletion code', async () => {
    mock.load.mockRejectedValue(new Error('DB down'))
    const response = await POST(request([{ productId: 'valid', qty: 1 }]))
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'Product database unavailable', code: 'db_unavailable' })
    expect(mock.orders).not.toHaveBeenCalled()
    expect(mock.provider).not.toHaveBeenCalled()
  })
})
