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

type ProductImages = {
  id: string
  image?: string | null
  images?: string[] | null
  images360?: string[] | null
}

export function collectProductImageRefs(products: ProductImages[]): BackfillImageRef[] {
  const refs: BackfillImageRef[] = []
  for (const product of products) {
    const urls = [product.image, ...(product.images ?? []), ...(product.images360 ?? [])]
    for (const url of urls) {
      if (typeof url === 'string' && url.trim()) {
        refs.push({ productId: product.id, url: url.trim() })
      }
    }
  }
  return refs
}

/** Az összes kép terve. A korlátot és a folytatást a futtató kezeli, termékhatáron. */
export function planProductImageVariantBackfill(
  refs: BackfillImageRef[]
): BackfillPlan {
  const items: BackfillPlanItem[] = []
  const skipped: BackfillPlan['skipped'] = []
  const seen = new Set<string>()

  for (const ref of refs) {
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
  }

  return { items, skipped }
}

/** Egy fájl állapota a CDN-en. `modified`: Last-Modified ezredmásodpercben, ha a szerver küldi. */
export type RemoteFile = { exists: boolean; modified: number | null }

/** Hiányzik, vagy az eredetit azóta azonos néven lecserélték. */
export function variantNeedsWork(original: RemoteFile, variant: RemoteFile): boolean {
  if (!variant.exists) return true
  if (original.modified == null || variant.modified == null) return false
  return original.modified > variant.modified
}

export type BackfillRunResult = {
  dryRun: boolean
  todo: Array<{ productId: string; originalUrl: string; storagePaths: string[] }>
  uploaded: string[]
  skipped: BackfillPlan['skipped']
  failed: Array<{ productId: string; url: string; error: string }>
  /** Az utolsó teljesen feldolgozott termék, ha maradt még. Innen folytatható. */
  nextAfterId: string | null
}

/**
 * Végigmegy a termékeken, és csak a hiányzó vagy elavult változatokkal dolgozik.
 * A korlát a munkát igénylő képekre vonatkozik, és mindig termékhatáron áll meg,
 * ezért a folytatás nem ismétel. Egy hibás kép nem állítja meg a többit.
 */
export async function runVariantBackfill(
  products: ProductImages[],
  options: { dryRun: boolean; afterId?: string | null; limit: number },
  deps: {
    probe: (url: string) => Promise<RemoteFile>
    make: (item: BackfillPlanItem, widths: ProductImageVariantWidth[]) => Promise<void>
  }
): Promise<BackfillRunResult> {
  let start = 0
  if (options.afterId) {
    const at = products.findIndex((p) => p.id === options.afterId)
    if (at < 0) throw new Error(`Nincs ilyen termék: --after-id=${options.afterId}`)
    start = at + 1
  }
  const { items, skipped } = planProductImageVariantBackfill(
    collectProductImageRefs(products.slice(start))
  )
  const byProduct = new Map<string, BackfillPlanItem[]>()
  for (const item of items) {
    byProduct.set(item.productId, [...(byProduct.get(item.productId) ?? []), item])
  }

  const result: BackfillRunResult = {
    dryRun: options.dryRun,
    todo: [],
    uploaded: [],
    skipped,
    failed: [],
    nextAfterId: null,
  }
  for (let i = start; i < products.length; i++) {
    for (const item of byProduct.get(products[i].id) ?? []) {
      try {
        const original = await deps.probe(item.originalUrl)
        if (!original.exists) throw new Error('Az eredeti kép nem érhető el.')
        const missing = []
        for (const variant of item.variants) {
          if (variantNeedsWork(original, await deps.probe(variant.url))) missing.push(variant)
        }
        if (missing.length === 0) continue
        const storagePaths = missing.map((v) => v.storagePath)
        result.todo.push({ productId: item.productId, originalUrl: item.originalUrl, storagePaths })
        if (options.dryRun) continue
        await deps.make(item, missing.map((v) => v.width))
        result.uploaded.push(...storagePaths)
      } catch (err) {
        result.failed.push({
          productId: item.productId,
          url: item.originalUrl,
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }
    if (result.todo.length >= options.limit && i < products.length - 1) {
      result.nextAfterId = products[i].id
      break
    }
  }
  return result
}
