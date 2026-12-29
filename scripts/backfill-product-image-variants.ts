/**
 * Shop termékkép 400/800/1200 WebP változatok pótlása.
 *
 * Alapértelmezés: dry-run, Bunny írás nélkül.
 *
 *   npx tsx scripts/backfill-product-image-variants.ts
 *   npx tsx scripts/backfill-product-image-variants.ts --dry-run --limit=20
 *
 * Apply (NEM futtatandó éles Bunny-n ebben a feladatban):
 *   ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1 npx tsx scripts/backfill-product-image-variants.ts --apply --limit=5
 *
 * Az eredeti fájl megmarad. Restart: --after-id=<productId>
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { uploadBytesToBunnyStoragePath } from '@/lib/image-optimize'
import { encodeProductImageVariants } from '@/lib/product-image-variant-encode'
import {
  canApplyVariantBackfill,
  parseBackfillArgs,
  runVariantBackfill,
  type BackfillPlanItem,
  type RemoteFile,
} from '@/lib/product-image-variant-backfill'
import type { ProductImageVariantWidth } from '@/lib/product-image-variants'

async function downloadOriginal(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Eredeti letöltés sikertelen (${res.status}): ${url}`)
  }
  return Buffer.from(await res.arrayBuffer())
}

/** Csak olvas. A 404 hiányzó fájl; más hibakódnál nem találgatunk. */
async function probe(url: string): Promise<RemoteFile> {
  const res = await fetch(url, { method: 'HEAD', cache: 'no-store' })
  if (res.status === 404) return { exists: false, modified: null }
  if (!res.ok) throw new Error(`Ellenőrzés sikertelen (${res.status}): ${url}`)
  const modified = Date.parse(res.headers.get('last-modified') ?? '')
  return { exists: true, modified: Number.isFinite(modified) ? modified : null }
}

async function make(item: BackfillPlanItem, widths: ProductImageVariantWidth[]): Promise<void> {
  const encoded = await encodeProductImageVariants(await downloadOriginal(item.originalUrl))
  for (const variant of encoded) {
    const target = item.variants.find((v) => v.width === variant.width)
    if (!target || !widths.includes(variant.width)) continue
    await uploadBytesToBunnyStoragePath(target.storagePath, variant.buffer, 'image/webp')
    console.log(`feltöltve ${target.storagePath} (${variant.buffer.length} B, q=${variant.quality})`)
  }
}

async function main() {
  const args = parseBackfillArgs(process.argv.slice(2))
  console.log(
    args.dryRun
      ? 'Dry-run: nincs Bunny feltöltés, felülírás vagy törlés.'
      : 'APPLY mód – csak ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1 mellett.'
  )

  if (!isDbConfigured()) {
    console.error('DATABASE_URL hiányzik – a dry-run listához adatbázis kell. Bunny hívás nincs.')
    process.exitCode = 1
    return
  }

  if (!args.dryRun && !canApplyVariantBackfill()) {
    console.error('Apply blokkolva. Állítsd: ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1')
    process.exitCode = 1
    return
  }
  if (!args.dryRun && !isBunnyUploadConfigured()) {
    console.error('Bunny Storage nincs konfigurálva – apply megszakítva.')
    process.exitCode = 1
    return
  }

  const products = await prisma.product.findMany({
    select: { id: true, image: true, images: true, images360: true },
    orderBy: { id: 'asc' },
  })
  const result = await runVariantBackfill(products, args, { probe, make })

  console.log(`Változatot igénylő kép: ${result.todo.length}, kihagyva: ${result.skipped.length}`)
  for (const item of result.todo) {
    console.log(`  ${item.productId}  ${item.originalUrl}`)
    for (const path of item.storagePaths) console.log(`    → ${path}`)
  }
  for (const item of result.failed) {
    console.error(`  HIBA ${item.productId}  ${item.url}: ${item.error}`)
  }
  if (result.failed.length > 0) process.exitCode = 1
  if (result.nextAfterId) {
    console.log(`Folytatás: --after-id=${result.nextAfterId}`)
  } else {
    console.log('Minden termék sorra került.')
  }
  if (args.dryRun) {
    console.log('Dry-run kész. Apply: ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1 ... --apply --limit=N')
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
