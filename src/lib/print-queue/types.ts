export const PRINT_QUEUE_STATUSES = [
  'queued',
  'assigned',
  'printing',
  'done',
  'failed',
] as const

export type PrintQueueStatus = (typeof PRINT_QUEUE_STATUSES)[number]

export type PrintQueueItemRecord = {
  id: string
  orderId: string
  productId: string | null
  orderItemId: string | null
  productName: string
  category: string
  material: string
  color: string | null
  quantity: number
  status: string
  assignedPrinter: string | null
  assignedBot: string | null
  estimatedPrintMinutes: number
  orderedAt: Date
  startedAt: Date | null
  completedAt: Date | null
  priority: number
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

export type PrintQueueItemView = PrintQueueItemRecord & {
  elapsedSinceOrderMinutes: number
  isDelayed: boolean
}

export type PrintQueueGroup = {
  category: string
  material: string
  items: PrintQueueItemView[]
}

export type PrintQueueSummary = {
  total: number
  queued: number
  assigned: number
  printing: number
  done: number
  failed: number
  delayed: number
}