import { Prisma } from '@prisma/client'
import { FORWARD_DONE_STATUS } from '@/lib/crypto-treasury/constants'
import { dec, decStr, hufInt } from '@/lib/crypto-treasury/decimal'
import type { TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'
import { latestRate } from '@/lib/crypto-treasury/rates'

export function unsweptBalance(
  entries: TreasuryLedgerEntry[],
  rateLogs: TreasuryRateLog[]
): Record<string, unknown> {
  const perAsset = new Map<string, Prisma.Decimal>()
  let oldest: string | null = null
  let count = 0
  for (const e of entries) {
    if (e.forwardStatus === FORWARD_DONE_STATUS) continue
    count += 1
    const prev = perAsset.get(e.asset) ?? new Prisma.Decimal(0)
    perAsset.set(e.asset, prev.plus(dec(e.cryptoAmount)))
    if (!oldest || e.ts < oldest) oldest = e.ts
  }

  let total = new Prisma.Decimal(0)
  const missing: string[] = []
  const detail: Record<string, unknown> = {}
  for (const [asset, amt] of perAsset) {
    const lr = latestRate(rateLogs, asset, 'HUF')
    if (lr) {
      const v = amt.mul(dec(lr.price))
      total = total.plus(v)
      detail[asset] = {
        mennyiseg: decStr(amt),
        ertekFt: hufInt(v),
        arfolyam: lr.price,
        arfolyamTs: lr.ts,
      }
    } else {
      missing.push(asset)
      detail[asset] = { mennyiseg: decStr(amt), ertekFt: null, arfolyam: null, arfolyamTs: null }
    }
  }

  return {
    tetelek: count,
    eszkozok: detail,
    ertekFt: hufInt(total),
    hianyzoArfolyam: missing,
    legregebbiTs: oldest,
  }
}