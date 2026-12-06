import { describe, expect, it } from 'vitest'

function neighborIndices(length: number, index: number): number[] {
  if (length <= 0) return []
  if (length === 1) return [0]
  const prev = index <= 0 ? length - 1 : index - 1
  const next = index >= length - 1 ? 0 : index + 1
  return [...new Set([0, index, prev, next])]
}

describe('product gallery preload neighbors', () => {
  it('preloads first, active, and adjacent only', () => {
    expect(neighborIndices(5, 2).sort()).toEqual([0, 1, 2, 3].sort())
    expect(neighborIndices(5, 0).sort()).toEqual([0, 1, 4].sort())
  })
})