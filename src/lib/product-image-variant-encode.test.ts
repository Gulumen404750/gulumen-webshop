import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { encodeProductImageVariant, encodeProductImageVariants } from './product-image-variant-encode'
import { PRODUCT_CARD_IMAGE_MAX_BYTES } from './product-image-variants'

async function sampleOriginal(): Promise<Buffer> {
  return sharp({
    create: {
      width: 1200,
      height: 1200,
      channels: 3,
      background: { r: 180, g: 140, b: 90 },
    },
  })
    .webp({ quality: 85 })
    .toBuffer()
}

describe('encodeProductImageVariants', () => {
  it('writes 400, 800 and 1200 widths without enlarging past the original', async () => {
    const original = await sampleOriginal()
    const variants = await encodeProductImageVariants(original)
    expect(variants.map((v) => v.width)).toEqual([400, 800, 1200])
    for (const variant of variants) {
      const meta = await sharp(variant.buffer).metadata()
      expect(meta.format).toBe('webp')
      expect(meta.width).toBe(variant.width)
    }
  })

  it('keeps an 800 px card variant at most 100 kB for a typical studio-sized original', async () => {
    const original = await sampleOriginal()
    const card = await encodeProductImageVariant(original, 800)
    expect(card.buffer.length).toBeLessThanOrEqual(PRODUCT_CARD_IMAGE_MAX_BYTES)
  })
})
