import { optimizeImageToWebp, persistOptimizedWebp } from '@/lib/image-optimize'
import { MAX_IMAGE_INPUT_SIZE } from '@/lib/image-limits'
import { isAllowedImageFile } from '@/lib/image-file-validation'
import { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'
import { isWebpBuffer } from '@/lib/webp-magic'

export { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS }
export { isAllowedImageFile } from '@/lib/image-file-validation'

export async function uploadOptimizedImageFile(
  file: File,
  filenameBase: string,
  options: { clientOptimized?: boolean; persistentOnly?: boolean; withDisplayVariants?: boolean } = {}
): Promise<{ url: string; storage: 'bunny' | 'local' }> {
  if (file.size > MAX_IMAGE_INPUT_SIZE) {
    throw new Error(`max_size:${MAX_IMAGE_INPUT_SIZE}`)
  }
  if (!isAllowedImageFile(file)) {
    throw new Error('invalid_type')
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)
  const filename = `${filenameBase}.webp`
  /** Aukció: élesben csak Bunny – ne kerüljön ephemeral diskre. Dev-ben maradhat lokális. */
  const allowLocalFallback = options.persistentOnly
    ? process.env.NODE_ENV !== 'production'
    : true
  /** Kliens WebP ≤ ~600 KB: CDN-re közvetlenül, Sharp nélkül (CPU/Railway timeout csökkentése). */
  if (
    options.clientOptimized &&
    file.type === 'image/webp' &&
    file.size <= 650_000 &&
    isWebpBuffer(buffer)
  ) {
    return persistOptimizedWebp(filename, buffer, {
      allowLocalFallback,
      withDisplayVariants: options.withDisplayVariants,
    })
  }
  const optimized = await optimizeImageToWebp(buffer)
  return persistOptimizedWebp(filename, optimized, {
    allowLocalFallback,
    withDisplayVariants: options.withDisplayVariants,
  })
}