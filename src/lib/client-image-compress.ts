/** Böngészőben WebP tömörítés aukciós feltöltéshez (max 1920 px, ~150–500 KB cél). */
export const CLIENT_IMAGE_MAX_EDGE = 1920
const TARGET_MAX_BYTES = 500_000
const TARGET_MIN_BYTES = 150_000

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode_failed'))
    }
    img.src = url
  })
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode_failed'))),
      'image/webp',
      quality
    )
  })
}

/** Kép átméretezése és WebP tömörítés; EXIF orientációt a böngésző dekóder kezeli. */
export async function compressImageFileForUpload(file: File): Promise<File> {
  const img = await loadImageFromFile(file)
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  if (!w || !h) throw new Error('invalid_dimensions')

  const scale = Math.min(1, CLIENT_IMAGE_MAX_EDGE / Math.max(w, h))
  const tw = Math.max(1, Math.round(w * scale))
  const th = Math.max(1, Math.round(h * scale))

  const canvas = document.createElement('canvas')
  canvas.width = tw
  canvas.height = th
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas_unavailable')
  ctx.drawImage(img, 0, 0, tw, th)

  let quality = 0.86
  let blob = await canvasToWebpBlob(canvas, quality)
  let attempts = 0
  while (blob.size > TARGET_MAX_BYTES && quality > 0.52 && attempts < 12) {
    quality -= 0.05
    blob = await canvasToWebpBlob(canvas, quality)
    attempts += 1
  }
  attempts = 0
  while (blob.size < TARGET_MIN_BYTES && quality < 0.92 && attempts < 6) {
    quality += 0.03
    blob = await canvasToWebpBlob(canvas, quality)
    attempts += 1
  }

  const base = file.name.replace(/\.[^.]+$/, '') || 'photo'
  const safeName = `${base.slice(0, 48)}.webp`
  return new File([blob], safeName, { type: 'image/webp' })
}