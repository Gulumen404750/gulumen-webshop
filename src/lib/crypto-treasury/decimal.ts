import { Prisma } from '@prisma/client'

export function dec(raw: string | number | Prisma.Decimal): Prisma.Decimal {
  if (raw instanceof Prisma.Decimal) return raw
  return new Prisma.Decimal(String(raw))
}

export function decStr(d: Prisma.Decimal): string {
  return d.toFixed()
}

/** Egész Ft-re kerekítés (költség/árkülönbözet megjelenítés). */
export function hufInt(d: Prisma.Decimal): number {
  return d.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber()
}

export function parsePositiveDec(raw: string, label: string): Prisma.Decimal {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error(`${label}: üres érték.`)
  const d = new Prisma.Decimal(trimmed)
  if (!d.isFinite() || d.lte(0)) throw new Error(`${label}: pozitív szám szükséges.`)
  return d
}

export function parseNonNegDec(raw: string, label: string): Prisma.Decimal {
  const trimmed = raw.trim()
  if (!trimmed) return new Prisma.Decimal(0)
  const d = new Prisma.Decimal(trimmed)
  if (!d.isFinite() || d.lt(0)) throw new Error(`${label}: nem negatív szám szükséges.`)
  return d
}