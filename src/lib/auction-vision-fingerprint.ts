import { createHash } from 'crypto'

/** Megőrzi a borítókép sorrendet; opcionális tartalom revízió szerkesztés után. */
export function fingerprintImageUrls(urls: string[]): string {
  const norm = urls.filter(Boolean).join('|')
  return createHash('sha256').update(norm).digest('hex').slice(0, 32)
}

export function fingerprintAuctionImageSlots(
  slots: { url?: string; contentRevision?: number }[]
): string {
  const parts = slots
    .filter((s) => s.url)
    .map((s) => `${s.url}#${s.contentRevision ?? 0}`)
  return fingerprintImageUrls(parts)
}