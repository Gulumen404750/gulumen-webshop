/**
 * Meglévő shop képek méretváltozatainak pótlása.
 * Alapértelmezés: dry-run. Apply csak explicit kapcsolóval.
 * Az eredetit nem írja felül és nem törli.
 */
import {
  PRODUCT_IMAGE_VARIANT_WIDTHS,
  productImageVariantUrl,
  storagePathFromImageUrl,
  stripImageOptimizerParams,
  variantFilenameForOriginal,
  type ProductImageVariantWidth,
} from '@/lib/product-image-variants'

export type BackfillImageRef = {
  productId: string
  url: string
}

export type BackfillPlanItem = {
  productId: string
  originalUrl: string
  storagePath: string
  variants: Array<{ width: ProductImageVariantWidth; url: string; storagePath: string }>
}

export type BackfillPlan = {
  dryRun: boolean
  items: BackfillPlanItem[]
  skipped: Array<{ productId: string; url: string; reason: string }>
}

export function parseBackfillArgs(argv: string[]): {
  dryRun: boolean
  apply: boolean
  limit: number
  afterId: string | null
} {
  const apply = argv.includes('--apply')
  const dryRun = !apply || argv.includes('--dry-run')
  const limitArg = argv.find((a) => a.startsWith('--limit='))
  const afterArg = argv.find((a) => a.startsWith('--after-id='))
  const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1]) || 50) : 50
  const afterId = afterArg ? afterArg.slice('--after-id='.length).trim() || null : null
  return { dryRun: dryRun || !apply, apply: apply && !argv.includes('--dry-run'), limit, afterId }
}

export function canApplyVariantBackfill(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL === '1'
}

export function planProductImageVariantBackfill(
  refs: BackfillImageRef[],
  options: { dryRun?: boolean; afterId?: string | null; limit?: number } = {}
): BackfillPlan {
  const dryRun = options.dryRun !== false
  const limit = options.limit ?? 50
  const afterId = options.afterId ?? null
  const items: BackfillPlanItem[] = []
  const skipped: BackfillPlan['skipped'] = []
  const seen = new Set<string>()
  let passedCursor = !afterId

  for (const ref of refs) {
    if (!passedCursor) {
      if (ref.productId === afterId) passedCursor = true
      continue
    }
    const originalUrl = stripImageOptimizerParams(ref.url)
    if (!originalUrl) {
      skipped.push({ productId: ref.productId, url: ref.url, reason: 'empty' })
      continue
    }
    if (seen.has(originalUrl)) continue
    seen.add(originalUrl)

    const storagePath = storagePathFromImageUrl(originalUrl)
    if (!storagePath) {
      skipped.push({ productId: ref.productId, url: originalUrl, reason: 'not_first_party' })
      continue
    }

    items.push({
      productId: ref.productId,
      originalUrl,
      storagePath,
      variants: PRODUCT_IMAGE_VARIANT_WIDTHS.map((width) => ({
        width,
        url: productImageVariantUrl(originalUrl, width),
        storagePath: variantFilenameForOriginal(storagePath, width),
      })),
    })
    if (items.length >= limit) break
  }

  return { dryRun, items, skipped }
}

export function collectProductImageRefs(products: Array<{
  id: string
  image?: string | null
  images?: string[] | null
}>): BackfillImageRef[] {
  const refs: BackfillImageRef[] = []
  for (const product of products) {
    const urls = [product.image, ...(product.images ?? [])]
    for (const url of urls) {
      if (typeof url === 'string' && url.trim()) {
        refs.push({ productId: product.id, url: url.trim() })
      }
    }
  }
  return refs
}
