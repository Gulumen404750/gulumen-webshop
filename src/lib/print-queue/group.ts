import { PRINT_QUEUE_DELAY_THRESHOLD_MINUTES } from '@/lib/print-queue/config'
import type {
  PrintQueueGroup,
  PrintQueueItemRecord,
  PrintQueueItemView,
  PrintQueueSummary,
} from '@/lib/print-queue/types'

function compareQueueItems(a: PrintQueueItemRecord, b: PrintQueueItemRecord): number {
  if (b.priority !== a.priority) return b.priority - a.priority
  const ta = a.orderedAt.getTime()
  const tb = b.orderedAt.getTime()
  if (ta !== tb) return ta - tb
  return a.id.localeCompare(b.id)
}

export function enrichPrintQueueItem(
  item: PrintQueueItemRecord,
  nowMs: number = Date.now()
): PrintQueueItemView {
  const elapsedSinceOrderMinutes = Math.max(
    0,
    Math.floor((nowMs - item.orderedAt.getTime()) / 60_000)
  )
  const isDelayed =
    item.status === 'queued' && elapsedSinceOrderMinutes >= PRINT_QUEUE_DELAY_THRESHOLD_MINUTES

  return {
    ...item,
    elapsedSinceOrderMinutes,
    isDelayed,
  }
}

export function sortPrintQueueItems(items: PrintQueueItemRecord[]): PrintQueueItemRecord[] {
  return [...items].sort(compareQueueItems)
}

export function groupPrintQueueItems(
  items: PrintQueueItemRecord[],
  nowMs?: number
): { flat: PrintQueueItemView[]; groups: PrintQueueGroup[] } {
  const sorted = sortPrintQueueItems(items)
  const flat = sorted.map((item) => enrichPrintQueueItem(item, nowMs))

  const groupMap = new Map<string, PrintQueueGroup>()
  for (const view of flat) {
    const key = `${view.category}\0${view.material}`
    let group = groupMap.get(key)
    if (!group) {
      group = { category: view.category, material: view.material, items: [] }
      groupMap.set(key, group)
    }
    group.items.push(view)
  }

  const groups = [...groupMap.values()].sort((a, b) => {
    const cat = a.category.localeCompare(b.category, 'hu')
    if (cat !== 0) return cat
    return a.material.localeCompare(b.material, 'hu')
  })

  return { flat, groups }
}

export function summarizePrintQueue(items: PrintQueueItemView[]): PrintQueueSummary {
  const summary: PrintQueueSummary = {
    total: items.length,
    queued: 0,
    assigned: 0,
    printing: 0,
    done: 0,
    failed: 0,
    delayed: 0,
  }
  for (const item of items) {
    const s = item.status
    if (s === 'queued') summary.queued += 1
    else if (s === 'assigned') summary.assigned += 1
    else if (s === 'printing') summary.printing += 1
    else if (s === 'done') summary.done += 1
    else if (s === 'failed') summary.failed += 1
    if (item.isDelayed) summary.delayed += 1
  }
  return summary
}