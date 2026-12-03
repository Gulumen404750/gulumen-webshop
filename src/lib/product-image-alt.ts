/**
 * SEO-barát magyar alt szövegek termékképekhez (soha üres, soha nyers fájlnév).
 */
export type ProductImageAltContext =
  | 'card'
  | 'gallery-main'
  | 'gallery-thumb'
  | 'model3d'
  | 'open-graph'

export type BuildProductImageAltOptions = {
  context?: ProductImageAltContext
  /** 1-alapú képszám a galériában */
  index?: number
  colorName?: string
}

function cleanName(productName: string): string {
  const trimmed = productName.trim()
  return trimmed.length > 0 ? trimmed : 'Termék'
}

/**
 * Leíró magyar alt: terméknév + kontextus / nézet sorszám.
 */
export function buildProductImageAlt(
  productName: string,
  options: BuildProductImageAltOptions = {}
): string {
  const name = cleanName(productName)
  const context = options.context ?? 'gallery-main'
  const index = options.index
  const colorName = options.colorName?.trim()

  switch (context) {
    case 'card':
      return `${name} – Gulumen webshop termékkép`
    case 'gallery-thumb':
      return index != null && index > 0
        ? `${name} – ${index}. kép miniatűr`
        : `${name} – galéria miniatűr`
    case 'gallery-main':
      if (colorName) {
        const numbered =
          index != null && index > 1 ? `${index}. ` : ''
        return `${name} – ${colorName} szín, ${numbered}termékkép`
      }
      return index != null && index > 1
        ? `${name} – ${index}. termékkép`
        : `${name} – termékkép`
    case 'model3d':
      return `${name} – 3D modell megtekintés`
    case 'open-graph':
      return `${name} – Gulumen`
    default:
      return `${name} – termékkép`
  }
}