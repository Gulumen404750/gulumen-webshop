import { describe, expect, it } from 'vitest'
import { parseSafeOrderId, safeOrderModificationPath } from '@/lib/safe-order-path'

describe('safe-order-path', () => {
  it('accepts generated order id shape', () => {
    const id = 'ord_1733420000000_k9j2x1ab'
    expect(parseSafeOrderId(id)).toBe(id)
    expect(safeOrderModificationPath(id)).toBe(`/rendelesek/${id}/modositas`)
  })

  it('rejects external URLs and traversal', () => {
    expect(parseSafeOrderId('https://evil.test')).toBeNull()
    expect(parseSafeOrderId('ord_../admin')).toBeNull()
    expect(safeOrderModificationPath('//evil.test')).toBeNull()
  })
})