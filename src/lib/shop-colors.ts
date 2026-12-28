import {
  normalizeColorVariants,
  normalizeHexColor,
  slugifyColorId,
  SHOP_COLOR_PREFIX,
  type ColorVariant,
} from '@/lib/filamentColors'
import { defaultMaterialForProduct } from '@/lib/filamentMaterials'

/**
 * A boltban választható filamentszínek a SHOP_COLORS környezeti változóból.
 * Formátum: „Narancs|Orange|Orange|Portocaliu=#F98C36;Kék|Blue|Blau|Albastru=#2850E0” (hu|en|de|ro=hex).
 * A hex legyen a nyomtatóban lévő tekercs színe: a Stúdió ez alapján választ gépet.
 * Ha nincs beállítva, a bolt a korábbi módon működik.
 */
export function parseShopColors(raw: string | null | undefined): ColorVariant[] {
  const out: ColorVariant[] = []
  const seen = new Set<string>()
  for (const part of (raw ?? '').split(';')) {
    const at = part.lastIndexOf('=')
    if (at < 1) continue
    const hex = normalizeHexColor(part.slice(at + 1), '')
    const [name, en, de, ro] = part.slice(0, at).split('|').map((s) => s.trim())
    if (!hex || !name) continue
    const id = SHOP_COLOR_PREFIX + slugifyColorId(name, hex)
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      name,
      nameEn: en || undefined,
      nameDe: de || undefined,
      nameRo: ro || undefined,
      hex,
      images: [],
    })
  }
  return out
}

/** A termékhez kínált bolti színek. Üres, ha van saját, fotós színváltozata, vagy nem PLA-ból készül. */
export function shopColorsForProduct(
  row: { colorImages?: unknown; materials?: string[] | null; type?: string; sku?: string | null },
  raw: string | undefined = process.env.SHOP_COLORS,
  excluded: string | undefined = process.env.SHOP_COLORS_EXCLUDE
): ColorVariant[] {
  if (row.type === 'sourcing_deal') return []
  if (normalizeColorVariants(row.colorImages).some((v) => v.images.length > 0)) return []
  const material = defaultMaterialForProduct(row.materials)
  if (material && material !== 'PLA') return []
  const sku = row.sku?.trim()
  if (sku && (excluded ?? '').split(',').some((s) => s.trim() === sku)) return []
  const colors = parseShopColors(raw)
  return colors.length > 1 ? colors : []
}
