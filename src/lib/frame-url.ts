import { cleanCdnUrl } from '@/lib/cdn'
import { productImageVariantUrl, stripImageOptimizerParams } from '@/lib/product-image-variants'

export type FrameUrls = { src: string; fallback: string }

export function frameDisplayUrl(raw: string): FrameUrls {
  const original = stripImageOptimizerParams(cleanCdnUrl(raw) || raw)
  const variant = productImageVariantUrl(original, 1200)
  return { src: variant || original, fallback: original }
}

/** A kocka ténylegesen betölthető címe: a változat, vagy ha az hiányzik, az eredeti. */
export async function resolveFrameUrl(
  raw: string,
  load: (url: string) => Promise<boolean>
): Promise<string> {
  const { src, fallback } = frameDisplayUrl(raw)
  if (src && src !== fallback && (await load(src))) return src
  if (fallback) await load(fallback)
  return fallback
}

/** Lejátszáskor: a kipróbált cím, ismeretlen kockánál az eredeti. Hiányzó változatot nem kér újra. */
export function playbackFrameUrl(raw: string, resolved: Record<string, string>): string {
  return resolved[raw] ?? frameDisplayUrl(raw).fallback
}
