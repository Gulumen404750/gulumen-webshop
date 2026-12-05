import { optimizeImageToWebp, persistOptimizedWebp } from '@/lib/image-optimize'
import { MAX_IMAGE_INPUT_SIZE } from '@/lib/image-limits'
import { isAllowedImageFile } from '@/lib/image-file-validation'
import { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'

export { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS }
export { isAllowedImageFile } from '@/lib/image-file-validation'

export async function uploadOptimizedImageFile(
  file: File,
  filenameBase: string
): Promise<{ url: string; storage: 'bunny' | 'local' }> {
  if (file.size > MAX_IMAGE_INPUT_SIZE) {
    throw new Error(`max_size:${MAX_IMAGE_INPUT_SIZE}`)
  }
  if (!isAllowedImageFile(file)) {
    throw new Error('invalid_type')
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)
  const optimized = await optimizeImageToWebp(buffer)
  const filename = `${filenameBase}.webp`
  return persistOptimizedWebp(filename, optimized, { allowLocalFallback: true })
}