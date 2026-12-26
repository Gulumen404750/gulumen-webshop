/** RIFF....WEBP fejléc – a kliens `image/webp` MIME önmagában nem elég. */
export function isWebpBuffer(buffer: Buffer): boolean {
  if (buffer.length < 12) return false
  return (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  )
}
