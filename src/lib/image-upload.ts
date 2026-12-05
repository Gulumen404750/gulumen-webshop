import {
  MAX_IMAGE_INPUT_SIZE,
  optimizeImageToWebp,
  persistOptimizedWebp,
} from '@/lib/image-optimize'

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i

import { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'

export { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS }

export function isAllowedImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase()
  if (ALLOWED_TYPES.includes(mime)) return true
  if (!mime || mime === 'application/octet-stream') {
    return IMAGE_EXT_RE.test(file.name || '')
  }
  return false
}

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