import type { PrintQueueGroup, PrintQueueItemView, PrintQueueSummary } from '@/lib/print-queue/types'

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null
}

export type SerializedPrintQueueItem = Omit<
  PrintQueueItemView,
  'orderedAt' | 'startedAt' | 'completedAt' | 'createdAt' | 'updatedAt'
> & {
  orderedAt: string
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export function serializePrintQueueItem(item: PrintQueueItemView): SerializedPrintQueueItem {
  return {
    ...item,
    orderedAt: item.orderedAt.toISOString(),
    startedAt: iso(item.startedAt),
    completedAt: iso(item.completedAt),
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  }
}

export function serializePrintQueueResponse(params: {
  flat: PrintQueueItemView[]
  groups: PrintQueueGroup[]
  summary: PrintQueueSummary
  delayThresholdMinutes: number
}) {
  return {
    items: params.flat.map(serializePrintQueueItem),
    groups: params.groups.map((g) => ({
      category: g.category,
      material: g.material,
      items: g.items.map(serializePrintQueueItem),
    })),
    summary: params.summary,
    delayThresholdMinutes: params.delayThresholdMinutes,
  }
}