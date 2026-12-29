/**
 * Méretváltozatok mentése az eredeti mellé (Bunny vagy lokális uploads).
 * Az eredeti fájlt nem írja felül és nem törli.
 */
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { UPLOAD_DIR, uploadBytesToBunny } from '@/lib/image-optimize'
import { encodeProductImageVariants } from '@/lib/product-image-variant-encode'
import { variantFilenameForOriginal } from '@/lib/product-image-variants'

export type PersistVariantsResult = {
  written: string[]
  skipped: boolean
}

async function persistLocalVariant(relativePath: string, body: Buffer): Promise<void> {
  const filepath = path.join(process.cwd(), UPLOAD_DIR, relativePath)
  await mkdir(path.dirname(filepath), { recursive: true })
  await writeFile(filepath, body)
}

/**
 * Az eredeti WebP mellé kiírja a -w400/-w800/-w1200 fájlokat.
 * Hiba esetén az eredeti feltöltés eredménye megmarad (hívó logol).
 */
export async function persistProductImageVariants(
  originalFilename: string,
  originalWebp: Buffer,
  options: { allowLocalFallback?: boolean; folderOverride?: string } = {}
): Promise<PersistVariantsResult> {
  const variants = await encodeProductImageVariants(originalWebp)
  const written: string[] = []

  if (isBunnyUploadConfigured()) {
    for (const variant of variants) {
      const name = variantFilenameForOriginal(originalFilename, variant.width)
      await uploadBytesToBunny(name, variant.buffer, 'image/webp', options.folderOverride)
      written.push(name)
    }
    return { written, skipped: false }
  }

  const allowLocal = options.allowLocalFallback ?? process.env.NODE_ENV !== 'production'
  if (!allowLocal) {
    return { written, skipped: true }
  }

  for (const variant of variants) {
    const name = variantFilenameForOriginal(originalFilename, variant.width)
    await persistLocalVariant(name, variant.buffer)
    written.push(name)
  }
  return { written, skipped: false }
}
