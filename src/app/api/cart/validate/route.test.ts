import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ load: vi.fn(), rate: vi.fn() }))
vi.mock('@/lib/data', () => ({ getProductsByIdsAsync: mocks.load }))
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }))
import { POST } from './route'
const req = (productIds: unknown) => new Request('http://localhost/api/cart/validate', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productIds }),
})

describe('POST /api/cart/validate', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.rate.mockResolvedValue({ ok: true }) })
  it('returns only confirmed unavailable IDs with a non-cacheable response', async () => {
    mocks.load.mockResolvedValue([{ id: 'valid', active: true }, { id: 'hidden', active: false }, { id: 'archive', archived: true }])
    const response = await POST(req(['valid', 'hidden', 'archive', 'deleted']))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ unavailableProductIds: ['hidden', 'archive', 'deleted'] })
  })
  it('does not tell the client to delete anything when DB fails', async () => {
    mocks.load.mockRejectedValue(new Error('offline'))
    const response = await POST(req(['valid']))
    expect(response.status).toBe(503)
    expect(await response.json()).not.toHaveProperty('unavailableProductIds')
  })
  it('validates input and rate-limits without DB access', async () => {
    expect((await POST(req([null]))).status).toBe(400)
    mocks.rate.mockResolvedValue({ ok: false })
    expect((await POST(req(['valid']))).status).toBe(429)
    expect(mocks.load).not.toHaveBeenCalled()
  })
})
