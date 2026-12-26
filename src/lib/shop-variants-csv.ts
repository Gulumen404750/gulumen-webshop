import { computeVariantProfit } from '@/lib/shop-product-variants'
import { splitCsvLine } from '@/lib/csv-parse'
import { neutralizeCsvFormula } from '@/lib/csv-safe'

export const VARIANTS_CSV_SEPARATOR = ';'

export const VARIANTS_CSV_HEADERS = [
  'productId',
  'sku',
  'size',
  'label',
  'stock',
  'purchaseCostHuf',
  'priceHuf',
  'priceEur',
  'active',
  'marginHuf',
  'marginPercent',
] as const

export type VariantCsvRow = {
  productId: string
  sku: string
  size: string | null
  label: string | null
  stock: number
  purchaseCostHuf: number | null
  priceHuf: number | null
  priceEur: number | null
  active: boolean
}

function parseBool(v: string): boolean {
  const s = v.trim().toLowerCase()
  return s === '1' || s === 'true' || s === 'igen' || s === 'yes'
}

function parseIntOrNull(v: string): number | null {
  const t = v.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n) : null
}

export function parseVariantsCsv(text: string): { rows: VariantCsvRow[]; errors: string[] } {
  const errors: string[] = []
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows: [], errors: ['Üres vagy csak fejléc'] }

  const header = splitCsvLine(lines[0], VARIANTS_CSV_SEPARATOR).map((h) => h.trim().toLowerCase())
  const idx = (name: string) => header.indexOf(name.toLowerCase())
  for (const required of ['productid', 'sku', 'stock', 'active']) {
    if (idx(required) < 0) {
      return { rows: [], errors: [`Hiányzó kötelező oszlop: ${required}`] }
    }
  }

  const rows: VariantCsvRow[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], VARIANTS_CSV_SEPARATOR)
    const productId = cells[idx('productId')]?.trim() ?? ''
    const sku = cells[idx('sku')]?.trim() ?? ''
    if (!productId || !sku) {
      errors.push(`Sor ${i + 1}: productId és sku kötelező`)
      continue
    }
    const stockRaw = cells[idx('stock')] ?? ''
    const stock = parseIntOrNull(stockRaw)
    if (stock == null) {
      errors.push(`Sor ${i + 1}: stock kötelező`)
      continue
    }
    rows.push({
      productId,
      sku,
      size: cells[idx('size')]?.trim() || null,
      label: cells[idx('label')]?.trim() || null,
      stock,
      purchaseCostHuf: parseIntOrNull(cells[idx('purchaseCostHuf')] ?? ''),
      priceHuf: parseIntOrNull(cells[idx('priceHuf')] ?? ''),
      priceEur: parseIntOrNull(cells[idx('priceEur')] ?? ''),
      active: parseBool(cells[idx('active')] ?? ''),
    })
  }
  return { rows, errors }
}

export function buildVariantsCsv(
  rows: Array<VariantCsvRow & { marginHuf?: number; marginPercent?: number }>
): string {
  const lines = [VARIANTS_CSV_HEADERS.join(VARIANTS_CSV_SEPARATOR)]
  for (const r of rows) {
    const profit =
      r.priceHuf != null && r.purchaseCostHuf != null
        ? computeVariantProfit(r.priceHuf, r.purchaseCostHuf)
        : null
    lines.push(
      [
        neutralizeCsvFormula(r.productId),
        neutralizeCsvFormula(r.sku),
        neutralizeCsvFormula(r.size ?? ''),
        neutralizeCsvFormula(r.label ?? ''),
        String(r.stock),
        r.purchaseCostHuf ?? '',
        r.priceHuf ?? '',
        r.priceEur ?? '',
        r.active ? '1' : '0',
        profit?.marginHuf ?? '',
        profit?.marginPercent != null ? profit.marginPercent.toFixed(1) : '',
      ].join(VARIANTS_CSV_SEPARATOR)
    )
  }
  return '\uFEFF' + lines.join('\n')
}