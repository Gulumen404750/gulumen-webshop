import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('product list likes', () => {
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf-8')
  const batch = readFileSync(join(process.cwd(), 'src/context/ProductLikesBatchContext.tsx'), 'utf-8')
  const route = readFileSync(join(process.cwd(), 'src/app/api/products/likes/route.ts'), 'utf-8')
  const single = readFileSync(join(process.cwd(), 'src/app/api/products/[id]/like/route.ts'), 'utf-8')
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf-8')

  it('hides a zero count and does not fetch one like route per card', () => {
    expect(card).toContain('likesCount > 0')
    expect(card).toContain('HeartIcon')
    expect(card).not.toContain('/api/products/${product.id}/like')
    expect(card).toContain('ensureLikes(product.id)')
  })

  it('loads every visible card through one batched endpoint', () => {
    expect(batch).toContain('/api/products/likes?ids=')
    expect(layout).toContain('ProductLikesBatchProvider')
    expect(route).toContain('getLikesCounts')
    expect(route).toContain('parseProductLikeIds')
    expect(route).toContain('maxPerWindow: 120')
    expect(route).not.toContain('getLikesCount(')
  })

  it('keeps the single-product like toggle', () => {
    expect(single).toContain('export async function POST')
    expect(single).toContain('ProductLikes.toggleLike')
  })
})
