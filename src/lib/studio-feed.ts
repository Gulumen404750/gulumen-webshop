import { buildGyartasiRecept, parseOrderItemParameters } from '@/lib/production-payload'

/**
 * GulumenStudio rendeléslekérés: a Stúdió ezt a listát kérdezi le (GET, Bearer token).
 * Csak gyártási adat mehet ki: vevő-, cím- és fizetési mező SOHA.
 * A mezőnevek a Stúdió szűk szerződését követik (rendeles.py ALLOWED).
 */
export type StudioLine = {
  order_id: string
  line_id: string
  position: number
  sku: string
  product_name: string
  qty: number
  material: string
  color: string
  printable: boolean
  revision: string
  created_at: string
}

export type StudioFeedOrder = {
  id: string
  status: string
  createdAt: Date
  paidAt: Date | null
  refundStatus: string | null
  cancelRequestedAt: Date | null
  items: Array<{
    id: string
    productId: string
    qty: number
    fulfillmentType: string
    name: string | null
    sku: string | null
    parameters: unknown
  }>
}

/** Gyártható: kifizetett, nincs teljes visszatérítés, vitatott fizetés vagy lemondási kérelem. */
export function isOrderPrintable(
  order: Pick<StudioFeedOrder, 'status' | 'paidAt' | 'refundStatus' | 'cancelRequestedAt'>
): boolean {
  if (order.status !== 'paid' || !order.paidAt || order.cancelRequestedAt) return false
  const refund = order.refundStatus ?? 'none'
  return refund === 'none' || refund === 'partial'
}

export function buildStudioLines(
  orders: StudioFeedOrder[],
  skuByProductId: ReadonlyMap<string, string> = new Map(),
  /** Csak akkor él, ha a vevő nem választhatott színt. Üresen a Stúdió félreteszi a tételt. */
  defaultColor = ''
): StudioLine[] {
  const lines: StudioLine[] = []
  for (const order of orders) {
    const orderPrintable = isOrderPrintable(order)
    for (const item of order.items) {
      const parameters = parseOrderItemParameters(item.parameters)
      const { termek } = buildGyartasiRecept({
        rendelesAzonosito: order.id,
        nev: item.name,
        sku: item.sku || skuByProductId.get(item.productId) || null,
        qty: item.qty,
        parameters,
      })
      const material = termek.specifikaciok.anyag
      const color = parameters?.colorHex || termek.specifikaciok.szin || defaultColor
      const qty = termek.specifikaciok.darabszam
      lines.push({
        order_id: order.id,
        line_id: item.id,
        position: lines.length,
        sku: termek.sku,
        product_name: termek.nev || termek.sku,
        qty,
        material,
        color,
        printable: orderPrintable && item.fulfillmentType !== 'procurement',
        revision: [termek.sku, qty, material, color].join(':'),
        created_at: (order.paidAt ?? order.createdAt).toISOString(),
      })
    }
  }
  return lines
}
