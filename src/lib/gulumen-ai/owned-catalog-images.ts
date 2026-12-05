import { createHash } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isGulumenOwnedLearningLive } from '@/lib/gulumen-ai/training-consent'
import { archiveLearningImageFromUrl } from '@/lib/gulumen-ai/learning-image-store'
import { absoluteFirstPartyProductImages } from '@/lib/product-image-urls'

function productImageFingerprint(productId: string, urls: string[]): string {
  const payload = [productId, ...urls.sort()].join('|')
  return createHash('sha256').update(payload).digest('hex')
}

function collectProductImageUrls(p: {
  image: string
  images: string[]
  colorImages: unknown
}): string[] {
  return absoluteFirstPartyProductImages(p, 8)
}

/**
 * Tulajdonosi shop termékfotók archiválása vizuális tudáshoz (nem felhasználói hozzájárulás).
 * Ugyanaz a termék + képsor → skip (fingerprint a sync state-ben).
 */
export async function syncOwnedCatalogProductImages(): Promise<{
  skipped: boolean
  productsScanned: number
  imagesArchived: number
  reason?: string
}> {
  if (!isDbConfigured()) return { skipped: true, productsScanned: 0, imagesArchived: 0, reason: 'no_db' }
  if (!isGulumenOwnedLearningLive()) {
    return { skipped: true, productsScanned: 0, imagesArchived: 0, reason: 'owned_learning_off' }
  }

  const SETTING_KEY = 'gulumen_ai_catalog_image_fingerprint'
  const prevRow = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })
  const prevFp = prevRow?.value ?? null

  const products = await prisma.product.findMany({
    where: { archived: false, active: true },
    select: { id: true, image: true, images: true, colorImages: true },
  })

  const fpPayload = products
    .map((p) => `${p.id}:${collectProductImageUrls(p).join(',')}`)
    .sort()
    .join('|')
  const fp = createHash('sha256').update(fpPayload).digest('hex')
  if (prevFp === fp) {
    return { skipped: true, productsScanned: products.length, imagesArchived: 0, reason: 'unchanged' }
  }

  let imagesArchived = 0
  for (const p of products) {
    const urls = collectProductImageUrls(p)
    for (const url of urls) {
      const archived = await archiveLearningImageFromUrl(url, {
        consentBasis: 'platform_catalog',
      })
      if (archived) imagesArchived++
    }
  }

  await prisma.setting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: fp },
    update: { value: fp },
  })

  return { skipped: false, productsScanned: products.length, imagesArchived }
}