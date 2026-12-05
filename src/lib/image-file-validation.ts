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

export function isAllowedImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase()
  if (ALLOWED_TYPES.includes(mime)) return true
  if (!mime || mime === 'application/octet-stream') {
    return IMAGE_EXT_RE.test(file.name || '')
  }
  return false
}