import { Prisma } from '@prisma/client'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { parseOrderItemParameters } from '@/lib/production-payload'
import { DEFAULT_ESTIMATED_PRINT_MINUTES } from '@/lib/print-queue/config'

function isPrintableCategory(category: string): boolean {
  const c = category.trim().toLowerCase()
  return c.startsWith('3d') || c.includes('nyomtat')
}

function resolveMaterial(
  parameters: ReturnType<typeof parseOrderItemParameters>,
  productMaterials: string[]
): string {
  const fromParams = parameters?.materialName?.trim()
  if (fromParams) return fromParams.toUpperCase()
  const first = productMaterials.find((m) => m?.trim())
  if (first) return first.trim().toUpperCase()
  return 'PETG'
}

function resolveColor(parameters: ReturnType<typeof parseOrderItemParameters>): string | null {
  const name = parameters?.colorName?.trim()
  return name || null
}

function resolveEstimatedMinutes(productMinutes: number | null | undefined): number {
  if (typeof productMinutes === 'number' && productMinutes > 0) return productMinutes
  return DEFAULT_ESTIMATED_PRINT_MINUTES
}

function itemNeedsPrintQueue(product: {
  category: string
  materials: string[]
  modelUrl: string | null
  estimatedPrintMinutes: number | null
}): boolean {
  if (isPrintableCategory(product.category)) return true
  if (product.materials.length > 0) return true
  if (product.modelUrl?.trim()) return true
  return false
}

/**
 * Fizetés után: nyomtatási sor tételek létrehozása (idempotens rendelés szinten).
 */
export async function enqueueOrderForPrinting(orderId: string): Promise<{ created: number }> {
  if (!isDbConfigured()) return { created: 0 }

  const existing = await prisma.printQueueItem.count({ where: { orderId } })
  if (existing > 0) return { created: 0 }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  })
  if (!order || order.items.length === 0) return { created: 0 }

  const productIds = [...new Set(order.items.map((i) => i.productId).filter(Boolean))]
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      category: true,
      materials: true,
      modelUrl: true,
      estimatedPrintMinutes: true,
      name: true,
    },
  })
  const productById = new Map(products.map((p) => [p.id, p]))

  const orderedAt = order.paidAt ?? order.createdAt
  const rows: Prisma.PrintQueueItemCreateManyInput[] = []

  for (const item of order.items) {
    const product = productById.get(item.productId)
    if (!product) continue
    const parameters = parseOrderItemParameters(item.parameters)
    if (!itemNeedsPrintQueue(product) && !parameters?.materialName) continue

    rows.push({
      orderId: order.id,
      productId: product.id,
      orderItemId: item.id,
      productName: item.name?.trim() || product.name,
      category: product.category,
      material: resolveMaterial(parameters, product.materials),
      color: resolveColor(parameters),
      quantity: item.qty,
      status: 'queued',
      estimatedPrintMinutes: resolveEstimatedMinutes(product.estimatedPrintMinutes),
      orderedAt,
      priority: 0,
    })
  }

  if (rows.length === 0) return { created: 0 }

  const result = await prisma.printQueueItem.createMany({
    data: rows,
    skipDuplicates: true,
  })

  return { created: result.count }
}

/** Webhook mellékhatás: hiba esetén csak log, nem dob tovább. */
export async function enqueueOrderForPrintingSafe(orderId: string): Promise<void> {
  try {
    const { created } = await enqueueOrderForPrinting(orderId)
    if (created > 0) {
      logger.info({ orderId, created }, 'nyomtatási sor feltöltve')
    }
  } catch (err) {
    logger.error({ err, orderId }, 'nyomtatási sor feltöltése sikertelen')
  }
}