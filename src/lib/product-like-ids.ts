/** Egy listanézet like-számlálói egy kérésben. A shop első oldala 12 kártya. */
export const MAX_LIKE_BATCH = 80

const MAX_PRODUCT_ID_LENGTH = 128
const ID_PATTERN = /^[A-Za-z0-9_-]+$/

/**
 * `ids` query: vesszővel elválasztott termékazonosítók.
 * Túl hosszú, üres és ismeretlen karakterű elemek kimaradnak; az ismétlődés is.
 */
export function parseProductLikeIds(raw: string | null | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const ids: string[] = []
  for (const part of raw.split(',')) {
    const id = part.trim()
    if (!id || id.length > MAX_PRODUCT_ID_LENGTH || !ID_PATTERN.test(id) || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
    if (ids.length >= MAX_LIKE_BATCH) break
  }
  return ids
}
