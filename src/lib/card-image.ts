import { cdnCardUrl } from '@/lib/cdn'
import { getGalleryImagesForColor } from '@/lib/filamentColors'

type CardImageSource = {
  image?: string | null
  images?: string[]
  colorImages?: Parameters<typeof getGalleryImagesForColor>[0]['colorImages']
}

/**
 * Listakártya kép: a beállított lista/fő kép, különben a termékoldal első galériaképe,
 * és csak ha egyik sincs, a helyettesítő.
 */
export function resolveProductCardImageSrc(product: CardImageSource): string {
  const direct = typeof product.image === 'string' ? product.image.trim() : ''
  if (direct) return cdnCardUrl(direct)
  const gallery = getGalleryImagesForColor({
    image: undefined,
    images: product.images,
    colorImages: product.colorImages,
  })[0]
  return cdnCardUrl(gallery || '')
}
