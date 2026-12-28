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
  collectProductImageRefs,
  parseBackfillArgs,
  planProductImageVariantBackfill,
} from '@/lib/product-image-variant-backfill'

async function downloadOriginal(url: string): Promise<Buffer> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Eredeti letöltés sikertelen (${res.status}): ${url}`)
  }
  return Buffer.from(await res.arrayBuffer())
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

  const products = await prisma.product.findMany({
    select: { id: true, image: true, images: true },
    orderBy: { id: 'asc' },
  })
  const plan = planProductImageVariantBackfill(collectProductImageRefs(products), {
    dryRun: args.dryRun,
    afterId: args.afterId,
    limit: args.limit,
  })

  console.log(`Tervezett képek: ${plan.items.length}, kihagyva: ${plan.skipped.length}`)
  for (const item of plan.items) {
    console.log(`  ${item.productId}  ${item.originalUrl}`)
    for (const variant of item.variants) {
      console.log(`    → ${variant.storagePath}`)
    }
  }

  if (args.dryRun) {
    console.log('\nDry-run kész. Apply: ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1 ... --apply --limit=N')
    return
  }

  if (!canApplyVariantBackfill()) {
    console.error('Apply blokkolva. Állítsd: ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1')
    process.exitCode = 1
    return
  }
  if (!isBunnyUploadConfigured()) {
    console.error('Bunny Storage nincs konfigurálva – apply megszakítva.')
    process.exitCode = 1
    return
  }

  let lastId: string | null = args.afterId
  for (const item of plan.items) {
    const original = await downloadOriginal(item.originalUrl)
    const encoded = await encodeProductImageVariants(original)
    for (const variant of encoded) {
      const target = item.variants.find((v) => v.width === variant.width)
      if (!target) continue
      await uploadBytesToBunnyStoragePath(target.storagePath, variant.buffer, 'image/webp')
      console.log(`feltöltve ${target.storagePath} (${variant.buffer.length} B, q=${variant.quality})`)
    }
    lastId = item.productId
  }
  if (lastId) {
    console.log(`Kész. Következő restart: --after-id=${lastId}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
