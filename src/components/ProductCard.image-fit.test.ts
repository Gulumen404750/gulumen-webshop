import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('product card full-image framing', () => {
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf8')
  it('uses a responsive safe area for both the still and lazy 3D hover', () => {
    const media = card.slice(card.indexOf('data-product-card-media'), card.indexOf('absolute top-3 right-3'))
    expect(media).toContain('absolute inset-[5%]')
    expect(media).toContain('data-product-card-safe-area')
    expect(media).toContain('fit="contain"')
    expect(media).not.toContain('fit="cover"')
    expect(media).toContain('{preview.active && <ProductInteractiveMedia')
  })
  it('retains existing card links, product color and wishlist controls', () => {
    expect(card).toContain('href={cardHref}')
    expect(card).toContain('selectedColorHex={previewColor?.hex}')
    expect(card).toContain('onClick={onWishlistLikeClick}')
    expect(card).toContain('onPointerLeave={preview.stop}')
  })
})
