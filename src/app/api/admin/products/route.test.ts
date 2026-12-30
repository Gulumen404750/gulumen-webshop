import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireAdminPermission = vi.fn()
const isDbConfigured = vi.fn()
const findUnique = vi.fn()
const findMany = vi.fn()
const create = vi.fn()
const logAdminAction = vi.fn()
const ingestRemoteImageUrl = vi.fn()

vi.mock('@/lib/admin-auth', () => ({
  requireAdminPermission: (...args: unknown[]) => requireAdminPermission(...args),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => isDbConfigured(),
  prisma: {
    product: {
      findUnique: (...args: unknown[]) => findUnique(...args),
      findMany: (...args: unknown[]) => findMany(...args),
      create: (...args: unknown[]) => create(...args),
    },
  },
}))

vi.mock('@/lib/admin-audit', () => ({
  logAdminAction: (...args: unknown[]) => logAdminAction(...args),
}))

vi.mock('@/lib/revalidate-shop', () => ({
  revalidateShopProducts: vi.fn(),
}))

vi.mock('@/lib/ingest-remote-image', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ingest-remote-image')>()
  return {
    ...actual,
    ingestRemoteImageUrl: (...args: unknown[]) => ingestRemoteImageUrl(...args),
  }
})

describe('POST /api/admin/products image ingest', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminPermission.mockResolvedValue({
      ok: true,
      actor: { id: 'admin', username: 'admin', role: 'owner', bootstrap: true },
    })
    isDbConfigured.mockReturnValue(true)
    findUnique.mockResolvedValue(null)
    findMany.mockResolvedValue([])
    logAdminAction.mockResolvedValue(undefined)
    create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'new-id',
      ...data,
    }))
    ingestRemoteImageUrl.mockImplementation(async (url: string) => {
      return `https://gulumen.b-cdn.net/products/ingested-${url.split('/').pop()?.replace(/\W+/g, '')}.webp`
    })
  })

  it('stores Bunny CDN URLs instead of the pasted hotlink', async () => {
    const { POST } = await import('@/app/api/admin/products/route')
    const res = await POST(
      new Request('http://localhost/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: 'rolltop-teszt',
          name: 'Rolltop teszt',
          category: 'hatizsak',
          priceHuf: 12000,
          priceEur: 30,
          image: 'https://cdn.supplier.example/main.jpg',
          images: ['https://cdn.supplier.example/main.jpg', 'https://cdn.supplier.example/side.jpg'],
        }),
      })
    )
    expect(res.status).toBe(200)
    expect(ingestRemoteImageUrl).toHaveBeenCalled()
    const payload = create.mock.calls[0][0] as { data: { image: string; images: string[]; sku?: string } }
    expect(payload.data.image).toMatch(/^https:\/\/gulumen\.b-cdn\.net\//)
    expect(payload.data.images.every((u) => u.startsWith('https://gulumen.b-cdn.net/'))).toBe(true)
    expect(payload.data.image).not.toContain('supplier.example')
    expect(payload.data.sku).toBe('GUL-0000000001')
  })

  it('strips AccessKey from pasted CDN URLs before persisting', async () => {
    const { POST } = await import('@/app/api/admin/products/route')
    const res = await POST(
      new Request('http://localhost/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: 'cdn-key-test',
          name: 'CDN key test',
          category: 'hatizsak',
          priceHuf: 12000,
          priceEur: 30,
          image: 'https://gulumen.b-cdn.net/products/x.webp?AccessKey=must-not-store',
          images: ['https://gulumen.b-cdn.net/products/x.webp?AccessKey=must-not-store'],
        }),
      })
    )
    expect(res.status).toBe(200)
    const payload = create.mock.calls[0][0] as { data: { image: string; images: string[] } }
    const stored = JSON.stringify(payload.data).toLowerCase()
    expect(stored).not.toContain('accesskey')
    expect(payload.data.image).toBe('https://gulumen.b-cdn.net/products/x.webp')
  })

  it('returns 400 and does not create the product when ingest fails', async () => {
    const { RemoteImageIngestError } = await import('@/lib/ingest-remote-image')
    ingestRemoteImageUrl.mockRejectedValue(
      new RemoteImageIngestError('A kép nem tölthető le', 'fetch', 'https://cdn.supplier.example/main.jpg')
    )
    const { POST } = await import('@/app/api/admin/products/route')
    const res = await POST(
      new Request('http://localhost/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: 'rolltop-teszt',
          name: 'Rolltop teszt',
          category: 'hatizsak',
          priceHuf: 12000,
          priceEur: 30,
          image: 'https://cdn.supplier.example/main.jpg',
        }),
      })
    )
    expect(res.status).toBe(400)
    expect(create).not.toHaveBeenCalled()
    const body = await res.json()
    expect(body.error).toMatch(/nem tölthető le/i)
  })

  const validProduct = { slug: 'test-product', name: 'Test product', category: 'hatizsak', priceHuf: 12000, priceEur: 30 }
  const nullableFields = {
    discountPriceHuf: null, discountPriceEur: null, stock: null,
    dealStartAt: null, dealEndAt: null, previewFrom: null, maxOrders: null,
  }
  async function createProduct(fields: Record<string, unknown> = {}) {
    const { POST } = await import('@/app/api/admin/products/route')
    return POST(new Request('http://localhost/api/admin/products', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validProduct, ...fields }),
    }))
  }
  it('accepts explicit nulls from the new-product form and stores the existing defaults', async () => {
    const res = await createProduct(nullableFields)
    expect(res.status).toBe(200)
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ ...nullableFields, stock: -1 }) })
  })
  it('preserves the defaults when optional fields are omitted', async () => {
    expect((await createProduct()).status).toBe(200)
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ ...nullableFields, stock: -1 }) })
  })
  it('preserves explicit zero stock, discount values and valid deal dates', async () => {
    const date = '2027-01-01T10:00:00.000Z'
    expect((await createProduct({ stock: 0, maxOrders: 0, discountPriceHuf: 10000, discountPriceEur: 25,
      dealStartAt: date, dealEndAt: date, previewFrom: date })).status).toBe(200)
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ stock: 0, maxOrders: 0,
      discountPriceHuf: 10000, discountPriceEur: 25, dealStartAt: new Date(date),
      dealEndAt: new Date(date), previewFrom: new Date(date) }) })
  })
  it.each([{ stock: -2 }, { stock: 1.5 }, { discountPriceHuf: -1 }, { discountPriceEur: '25' },
    { maxOrders: -1 }, { dealStartAt: 'invalid' }, { dealEndAt: 'invalid' }, { previewFrom: 'invalid' },
    { priceHuf: null }, { priceEur: null }])('rejects invalid input %j without creating a product', async (fields) => {
    expect((await createProduct(fields)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })
  it('stores a valid modelUrl without treating it as a product image', async () => {
    const modelUrl = 'https://cdn.example.com/model.glb'
    expect((await createProduct({ modelUrl })).status).toBe(200)
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ modelUrl }) })
    expect(ingestRemoteImageUrl).not.toHaveBeenCalled()
  })
  it.each(['http://example.com/model.glb', 'data:text/html,test', 'https://u:p@example.com/model.glb', 'https://example.com/model.glb?AccessKey=secret'])('rejects invalid model URL %s', async (modelUrl) => {
    expect((await createProduct({ modelUrl })).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

})
