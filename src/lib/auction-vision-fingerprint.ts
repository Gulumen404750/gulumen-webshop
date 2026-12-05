import { createHash } from 'crypto'

export function fingerprintImageUrls(urls: string[]): string {
  const norm = [...urls].sort().join('|')
  return createHash('sha256').update(norm).digest('hex').slice(0, 32)
}