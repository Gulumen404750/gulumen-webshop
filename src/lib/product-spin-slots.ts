import { PRODUCT_SPIN_MAX_CARD_VIEWERS } from '@/lib/product-turntable'

const active = new Set<string>()
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

/** Lista-kártya foglal egy nézőhelyet. A termékoldal nem használja. */
export function acquireCardSpinSlot(id: string): boolean {
  if (active.has(id)) return true
  if (active.size >= PRODUCT_SPIN_MAX_CARD_VIEWERS) return false
  active.add(id)
  return true
}

export function releaseCardSpinSlot(id: string): void {
  if (!active.delete(id)) return
  notify()
}

export function subscribeCardSpinSlots(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function cardSpinSlotCount(): number {
  return active.size
}

export function resetCardSpinSlots(): void {
  active.clear()
  listeners.clear()
}
