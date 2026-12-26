import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextResponse } from 'next/server'

const requireAdminPermission = vi.fn()

vi.mock('@/lib/admin-auth', () => ({
  requireAdminPermission: (...args: unknown[]) => requireAdminPermission(...args),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => false,
  prisma: {},
}))

vi.mock('@/lib/marketplace-fees', () => ({
  getMarketplaceFeeConfig: vi.fn(),
  setMarketplaceFeeConfig: vi.fn(),
}))

vi.mock('@/lib/shop-variants-csv', () => ({
  parseVariantsCsv: vi.fn(() => ({ rows: [], errors: [] })),
  buildVariantsCsv: vi.fn(() => 'sku\n'),
}))

function unauthorized() {
  return {
    ok: false as const,
    response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
  }
}

describe('critical admin routes refuse unauthenticated callers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminPermission.mockResolvedValue(unauthorized())
  })

  it('blocks marketplace fees GET and PATCH without a valid admin gate', async () => {
    const { GET, PATCH } = await import('./marketplace/fees/route')
    expect((await GET()).status).toBe(401)
    expect(
      (
        await PATCH(
          new Request('http://localhost/api/admin/marketplace/fees', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sellerPercent: 1, buyerPercent: 1 }),
          })
        )
      ).status
    ).toBe(401)
  })

  it('blocks marketplace disputes GET and PATCH without a valid admin gate', async () => {
    const { GET, PATCH } = await import('./marketplace/disputes/route')
    expect((await GET()).status).toBe(401)
    expect(
      (
        await PATCH(
          new Request('http://localhost/api/admin/marketplace/disputes', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: 'd1', status: 'resolved' }),
          })
        )
      ).status
    ).toBe(401)
  })

  it('blocks product variant list/create without a valid admin gate', async () => {
    const { GET, POST } = await import('./products/[id]/variants/route')
    const params = { params: Promise.resolve({ id: 'prod_1' }) }
    expect((await GET(new Request('http://localhost/api/admin/products/prod_1/variants'), params)).status).toBe(
      401
    )
    expect(
      (
        await POST(
          new Request('http://localhost/api/admin/products/prod_1/variants', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sku: 'SKU-1' }),
          }),
          params
        )
      ).status
    ).toBe(401)
  })

  it('blocks product variant patch/delete without a valid admin gate', async () => {
    const { PATCH, DELETE } = await import('./products/[id]/variants/[variantId]/route')
    const params = { params: Promise.resolve({ id: 'prod_1', variantId: 'var_1' }) }
    expect(
      (
        await PATCH(
          new Request('http://localhost/api/admin/products/prod_1/variants/var_1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stock: 1 }),
          }),
          params
        )
      ).status
    ).toBe(401)
    expect(
      (
        await DELETE(
          new Request('http://localhost/api/admin/products/prod_1/variants/var_1', {
            method: 'DELETE',
          }),
          params
        )
      ).status
    ).toBe(401)
  })

  it('blocks variant CSV import and export without a valid admin gate', async () => {
    const { POST } = await import('./products/variants/import/route')
    const { GET } = await import('./products/variants/export/route')
    expect(
      (
        await POST(
          new Request('http://localhost/api/admin/products/variants/import', {
            method: 'POST',
            body: 'sku,productId\n',
          })
        )
      ).status
    ).toBe(401)
    expect((await GET()).status).toBe(401)
  })
})
