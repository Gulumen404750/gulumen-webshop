/**
 * Automatikus max (robot) mentés – tiszta logika unit tesztekhez.
 */
import {
  minimumNextBidHuf,
  type BidIncrementOptions,
} from '@/lib/auction-increment'

export type AutoBidSavePlan =
  | {
      ok: true
      mode: 'proxy_only'
      message: string
    }
  | {
      ok: true
      mode: 'proxy_and_opening_bid'
      openingBidHuf: number
    }
  | { ok: false; code: 'proxy_max_too_low' }

export function planAutoBidSave(input: {
  maxAmountHuf: number
  isHighBidder: boolean
  currentPriceHuf: number
  startPriceHuf: number
  hasBids: boolean
  incrementOpts: BidIncrementOptions
}): AutoBidSavePlan {
  const minNext = minimumNextBidHuf(
    input.currentPriceHuf,
    input.startPriceHuf,
    input.hasBids,
    input.incrementOpts
  )

  if (input.isHighBidder) {
    if (input.maxAmountHuf < input.currentPriceHuf) {
      return { ok: false, code: 'proxy_max_too_low' }
    }
    const message = `Automatikus licit aktív, maximum: ${input.maxAmountHuf.toLocaleString('hu-HU')} Ft.`
    return { ok: true, mode: 'proxy_only', message }
  }

  if (input.maxAmountHuf < minNext) {
    return { ok: false, code: 'proxy_max_too_low' }
  }

  return { ok: true, mode: 'proxy_and_opening_bid', openingBidHuf: minNext }
}