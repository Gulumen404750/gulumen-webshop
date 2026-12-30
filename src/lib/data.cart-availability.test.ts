import { beforeEach, describe, expect, it, vi } from 'vitest'
const db = vi.hoisted(() => ({ configured: vi.fn(), mockAllowed: vi.fn(), load: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ isDbConfigured: db.configured, shouldUseMockProductsFallback: db.mockAllowed }))
vi.mock('@/lib/products', () => ({ getProductsByIdsFromDb: db.load }))
import { getProductById, getProductsByIdsAsync } from './data'

describe('checkout product lookup', () => {
  beforeEach(() => { vi.clearAllMocks(); db.configured.mockReturnValue(true); db.mockAllowed.mockReturnValue(false) })
  it('never restores a missing real DB product from a mock ID, even on a partial DB response', async () => {
    expect(getProductById('3d-1')).toBeDefined()
    db.load.mockResolvedValue([{ id: 'valid' }])
    expect(await getProductsByIdsAsync(['valid', '3d-1', '3d-1'])).toEqual([{ id: 'valid' }])
    expect(db.load).toHaveBeenCalledWith(['valid', '3d-1'])
  })
  it('throws when DB is unavailable instead of treating every item as deleted', async () => {
    db.load.mockRejectedValue(new Error('DB down'))
    await expect(getProductsByIdsAsync(['3d-1'])).rejects.toThrow('DB down')
    db.configured.mockReturnValue(false)
    await expect(getProductsByIdsAsync(['3d-1'])).rejects.toThrow('Product database unavailable')
  })
  it('still permits dev-only mock products without DB', async () => {
    db.configured.mockReturnValue(false); db.mockAllowed.mockReturnValue(true)
    expect(await getProductsByIdsAsync(['3d-1', 'unknown'])).toEqual([getProductById('3d-1')])
    expect(db.load).not.toHaveBeenCalled()
  })
})
