import { getAdminSalePhase } from '@/lib/admin-sale-phase'
import { isRevenueEligibleShopOrder } from '@/lib/order-revenue-eligibility'
import { formatBudapestDateTimeLabel } from '@/lib/budapest-datetime'

export type SaleResultsPhase = 'running' | 'closed'

export type SaleProductConfig = {
  id: string
  name: string
  sku: string | null
  priceHuf: number
  discountPriceHuf: number | null
  onSale: boolean
  saleStartAt: Date | null
  saleEndAt: Date | null
  type: string
}

export type SaleOrderRow = {
  id: string
  status: string
  customerEmail: string | null
  createdAt: Date
  refundedAmount: number | null
  refundStatus: string | null
  items: Array<{
    productId: string
    qty: number
    priceHuf: number
  }>
}

export type LineNet = {
  netQty: number
  netRevenueHuf: number
}

export function orderItemsSubtotalHuf(
  items: Array<{ priceHuf: number; qty: number }>
): number {
  return items.reduce((s, i) => s + i.priceHuf * i.qty, 0)
}

/** Visszatérítés arányosítása tételsorokra (rendelés szintű refundedAmount). */
export function netLineFromOrderRefund(
  order: Pick<SaleOrderRow, 'refundedAmount' | 'refundStatus' | 'items'>,
  line: { priceHuf: number; qty: number }
): LineNet {
  const gross = line.priceHuf * line.qty
  const refunded = Math.max(0, Math.floor(Number(order.refundedAmount) || 0))
  const status = order.refundStatus ?? 'none'
  if (gross <= 0) return { netQty: 0, netRevenueHuf: 0 }
  if (refunded <= 0 || status === 'none') {
    return { netQty: line.qty, netRevenueHuf: gross }
  }
  if (status === 'full' && refunded >= orderItemsSubtotalHuf(order.items)) {
    return { netQty: 0, netRevenueHuf: 0 }
  }
  const subtotal = orderItemsSubtotalHuf(order.items)
  if (subtotal <= 0) return { netQty: line.qty, netRevenueHuf: gross }
  const share = refunded * (gross / subtotal)
  const netRevenueHuf = Math.max(0, Math.round(gross - share))
  const netQty =
    line.priceHuf > 0
      ? Math.min(line.qty, Math.max(0, Math.round(netRevenueHuf / line.priceHuf)))
      : 0
  return { netQty, netRevenueHuf }
}

export function isSalePriceLine(
  item: { priceHuf: number },
  product: Pick<SaleProductConfig, 'priceHuf' | 'discountPriceHuf'>
): boolean {
  if (product.discountPriceHuf == null) return false
  return item.priceHuf <= product.discountPriceHuf && item.priceHuf < product.priceHuf
}

export function saleWindowBounds(
  product: Pick<SaleProductConfig, 'saleStartAt' | 'saleEndAt'>,
  now: Date
): { start: Date; end: Date; running: boolean } | null {
  if (!product.saleStartAt) return null
  const start = product.saleStartAt
  const end =
    product.saleEndAt && product.saleEndAt.getTime() < now.getTime()
      ? product.saleEndAt
      : product.saleEndAt ?? now
  const running = now.getTime() < (product.saleEndAt?.getTime() ?? Number.POSITIVE_INFINITY)
  const effectiveEnd = running ? now : end
  if (effectiveEnd.getTime() <= start.getTime()) return null
  return { start, end: effectiveEnd, running }
}

export function baselineWindow(saleStart: Date, saleEnd: Date): { start: Date; end: Date } {
  const durationMs = saleEnd.getTime() - saleStart.getTime()
  return {
    start: new Date(saleStart.getTime() - durationMs),
    end: saleStart,
  }
}

function inHalfOpenRange(ts: number, start: Date, end: Date): boolean {
  return ts >= start.getTime() && ts < end.getTime()
}

export type ProductSaleMetrics = {
  productId: string
  name: string
  sku: string | null
  saleUnits: number | null
  saleRevenueHuf: number | null
  baselineUnits: number | null
  unitDelta: number | null
  warnings: string[]
}

export type SaleCampaignMetrics = {
  saleKey: string
  saleStartAt: string | null
  saleEndAt: string | null
  windowLabel: string
  baselineLabel: string
  dataQuality: 'ok' | 'limited'
  warnings: string[]
  summary: {
    saleUnits: number | null
    saleRevenueHuf: number | null
    baselineUnits: number | null
    unitDelta: number | null
  }
  products: ProductSaleMetrics[]
}

function saleCampaignKey(p: SaleProductConfig): string {
  const s = p.saleStartAt?.toISOString() ?? ''
  const e = p.saleEndAt?.toISOString() ?? ''
  return `${s}|${e}`
}

export function groupSaleProducts(
  products: SaleProductConfig[],
  phase: SaleResultsPhase,
  now: Date = new Date()
): Map<string, SaleProductConfig[]> {
  const map = new Map<string, SaleProductConfig[]>()
  for (const p of products) {
    if (p.type === 'sourcing_deal' || !p.onSale || p.discountPriceHuf == null) continue
    const adminPhase = getAdminSalePhase(
      {
        onSale: p.onSale,
        discountPriceHuf: p.discountPriceHuf,
        saleStartAt: p.saleStartAt?.toISOString() ?? null,
        saleEndAt: p.saleEndAt?.toISOString() ?? null,
      },
      now
    )
    if (phase === 'running' && adminPhase !== 'running') continue
    if (phase === 'closed' && adminPhase !== 'ended') continue
    const key = saleCampaignKey(p)
    const list = map.get(key) ?? []
    list.push(p)
    map.set(key, list)
  }
  return map
}

export function computeProductSaleMetrics(
  product: SaleProductConfig,
  orders: SaleOrderRow[],
  now: Date = new Date()
): ProductSaleMetrics {
  const warnings: string[] = []
  const window = saleWindowBounds(product, now)
  if (!window) {
    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      saleUnits: null,
      saleRevenueHuf: null,
      baselineUnits: null,
      unitDelta: null,
      warnings: ['Nincs akció kezdete vagy érvénytelen időablak — nincs összehasonlítás.'],
    }
  }

  if (!product.saleStartAt) {
    warnings.push('Hiányzó akció kezdete — előtte összehasonlítás nem értelmezhető.')
  }

  let saleUnits = 0
  let saleRevenueHuf = 0
  let baselineUnits = 0
  let ambiguousSaleLines = 0

  const baseline = baselineWindow(window.start, window.end)

  for (const order of orders) {
    if (!isRevenueEligibleShopOrder(order)) continue
    const ts = order.createdAt.getTime()

    for (const item of order.items) {
      if (item.productId !== product.id) continue
      const net = netLineFromOrderRefund(order, item)

      if (inHalfOpenRange(ts, window.start, window.end)) {
        if (isSalePriceLine(item, product)) {
          saleUnits += net.netQty
          saleRevenueHuf += net.netRevenueHuf
        } else if (item.priceHuf < product.priceHuf) {
          ambiguousSaleLines += 1
        }
      }

      if (product.saleStartAt && inHalfOpenRange(ts, baseline.start, baseline.end)) {
        baselineUnits += net.netQty
      }
    }
  }

  if (ambiguousSaleLines > 0) {
    warnings.push(
      `${ambiguousSaleLines} tétel az akciós ablakban nem egyezik a jelenlegi akciós árral — részleges adat.`
    )
  }

  const hasBaseline = Boolean(product.saleStartAt)
  return {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    saleUnits,
    saleRevenueHuf,
    baselineUnits: hasBaseline ? baselineUnits : null,
    unitDelta: hasBaseline ? saleUnits - baselineUnits : null,
    warnings,
  }
}

export function buildSaleResultsReport(
  products: SaleProductConfig[],
  orders: SaleOrderRow[],
  phase: SaleResultsPhase,
  now: Date = new Date()
): { phase: SaleResultsPhase; sales: SaleCampaignMetrics[] } {
  const groups = groupSaleProducts(products, phase, now)
  const sales: SaleCampaignMetrics[] = []

  for (const [saleKey, groupProducts] of groups) {
    const first = groupProducts[0]!
    const window = saleWindowBounds(first, now)
    const campaignWarnings: string[] = []
    if (!window) {
      campaignWarnings.push('Érvénytelen akciós időablak.')
    }
    const baseline = window ? baselineWindow(window.start, window.end) : null

    const productMetrics = groupProducts.map((p) => computeProductSaleMetrics(p, orders, now))

    const sumNullable = (vals: Array<number | null>, field: string): number | null => {
      if (vals.some((v) => v === null)) {
        campaignWarnings.push(`Összesítés nem értelmezhető: ${field} hiányzik legalább egy terméknél.`)
        return null
      }
      let total = 0
      for (const v of vals) total += v as number
      return total
    }

    const saleUnits = sumNullable(
      productMetrics.map((p) => p.saleUnits),
      'akciós darabszám'
    )
    const saleRevenueHuf = sumNullable(
      productMetrics.map((p) => p.saleRevenueHuf),
      'bevétel'
    )
    const baselineUnits = sumNullable(
      productMetrics.map((p) => p.baselineUnits),
      'bázis darabszám'
    )
    const unitDelta =
      saleUnits != null && baselineUnits != null ? saleUnits - baselineUnits : null

    for (const p of productMetrics) campaignWarnings.push(...p.warnings)

    sales.push({
      saleKey,
      saleStartAt: first.saleStartAt?.toISOString() ?? null,
      saleEndAt: first.saleEndAt?.toISOString() ?? null,
      windowLabel: window
        ? `${formatBudapestDateTimeLabel(window.start.toISOString())} – ${formatBudapestDateTimeLabel(window.end.toISOString())}`
        : '—',
      baselineLabel: baseline
        ? `${formatBudapestDateTimeLabel(baseline.start.toISOString())} – ${formatBudapestDateTimeLabel(baseline.end.toISOString())}`
        : '—',
      dataQuality: campaignWarnings.length > 0 ? 'limited' : 'ok',
      warnings: [...new Set(campaignWarnings)],
      summary: { saleUnits, saleRevenueHuf, baselineUnits, unitDelta },
      products: productMetrics,
    })
  }

  sales.sort((a, b) => {
    const ta = a.saleStartAt ? new Date(a.saleStartAt).getTime() : 0
    const tb = b.saleStartAt ? new Date(b.saleStartAt).getTime() : 0
    return tb - ta
  })

  return { phase, sales }
}