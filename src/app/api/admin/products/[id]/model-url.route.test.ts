import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ gate: vi.fn(), findUnique: vi.fn(), update: vi.fn(), ingest: vi.fn(), audit: vi.fn() }))
vi.mock('@/lib/admin-auth', () => ({ requireAdminPermission: mocks.gate }))
vi.mock('@/lib/prisma', () => ({ isDbConfigured: () => true, prisma: { product: { findUnique: mocks.findUnique, update: mocks.update } } }))
vi.mock('@/lib/ingest-product-images', () => ({ ingestProductImages: mocks.ingest }))
vi.mock('@/lib/revalidate-shop', () => ({ revalidateShopProducts: vi.fn() }))
vi.mock('@/lib/admin-audit', () => ({ logAdminAction: mocks.audit }))
vi.mock('@/lib/admin-anomaly-alert', () => ({ alertBulkDeleteIfAnomalousSafe: vi.fn() }))

async function patch(fields: Record<string, unknown>) {
  const { PATCH } = await import('./route')
  return PATCH(new Request('http://localhost/api/admin/products/fixture', {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
  }), { params: Promise.resolve({ id: 'fixture' }) })
}

describe('admin PATCH model URL', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.gate.mockResolvedValue({ ok: true, actor: { id: 'admin' } })
    mocks.findUnique.mockResolvedValue({ slug: 'fixture', category: '3d-konyha' })
    mocks.ingest.mockResolvedValue({ ingestedCount: 0 })
    mocks.update.mockImplementation(async ({ data }) => ({ id: 'fixture', slug: 'fixture', ...data }))
  })
  it('stores the link without fetching it as an image', async () => {
    const modelUrl = 'https://cdn.example.com/model.glb'
    expect((await patch({ modelUrl })).status).toBe(200)
    expect(mocks.ingest).toHaveBeenCalledWith(expect.not.objectContaining({ modelUrl }))
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'fixture' }, data: { modelUrl } })
    expect(mocks.gate).toHaveBeenCalledWith('products:write')
  })
  it('null unlinks the model, omission leaves it intact', async () => {
    expect((await patch({ modelUrl: null })).status).toBe(200)
    expect(mocks.update).toHaveBeenLastCalledWith({ where: { id: 'fixture' }, data: { modelUrl: null } })
    expect((await patch({ name: 'Test' })).status).toBe(200)
    expect(mocks.update).toHaveBeenLastCalledWith({ where: { id: 'fixture' }, data: { name: 'Test' } })
  })
  it.each(['http://example.com/model.glb', 'javascript:alert(1)', 'https://u:p@cdn.example/model.glb', 'https://cdn.example/model.glb?AccessKey=secret', '/models/model.stl'])('rejects %s before any write', async (modelUrl) => {
    expect((await patch({ modelUrl })).status).toBe(400)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.ingest).not.toHaveBeenCalled()
  })
  it('unauthenticated request is blocked before DB write', async () => {
    mocks.gate.mockResolvedValue({ ok: false, response: new Response('Unauthorized', { status: 401 }) })
    expect((await patch({ modelUrl: '/models/test.glb' })).status).toBe(401)
    expect(mocks.update).not.toHaveBeenCalled()
  })
})
