/**
 * 400 / 800 / 1200 px WebP változatok Sharp-pal. Az eredeti buffert nem módosítja.
 */
import sharp from 'sharp'
import {
  PRODUCT_CARD_IMAGE_MAX_BYTES,
  PRODUCT_IMAGE_VARIANT_WIDTHS,
  type ProductImageVariantWidth,
} from '@/lib/product-image-variants'

const VARIANT_QUALITY: Record<ProductImageVariantWidth, number> = {
  400: 72,
  800: 75,
  1200: 80,
}

export type EncodedProductImageVariant = {
  width: ProductImageVariantWidth
  buffer: Buffer
  quality: number
}

async function encodeAtWidth(
  input: Buffer,
  width: ProductImageVariantWidth,
  quality: number
): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize(width, width, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer()
}

/** 800 px kártyakép: minőség csökkentése, amíg ≤ 100 kB vagy a padló. */
export async function encodeProductImageVariant(
  input: Buffer,
  width: ProductImageVariantWidth
): Promise<EncodedProductImageVariant> {
  let quality = VARIANT_QUALITY[width]
  let buffer = await encodeAtWidth(input, width, quality)
  if (width === 800) {
    while (buffer.length > PRODUCT_CARD_IMAGE_MAX_BYTES && quality > 48) {
      quality -= 5
      buffer = await encodeAtWidth(input, width, quality)
    }
  }
  return { width, buffer, quality }
}

export async function encodeProductImageVariants(
  input: Buffer
): Promise<EncodedProductImageVariant[]> {
  const out: EncodedProductImageVariant[] = []
  for (const width of PRODUCT_IMAGE_VARIANT_WIDTHS) {
    out.push(await encodeProductImageVariant(input, width))
  }
  return out
}
