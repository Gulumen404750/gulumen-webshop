const MINOR_UNIT_CURRENCIES = new Set(['EUR', 'USD'])

export function normalizeAuctionListingCurrency(raw: string | null | undefined): string {
  const c = (raw ?? 'HUF').trim().toUpperCase()
  return c || 'HUF'
}

export function formatAuctionListingMoney(amount: number, currencyRaw: string): string {
  const currency = normalizeAuctionListingCurrency(currencyRaw)
  if (MINOR_UNIT_CURRENCIES.has(currency)) {
    const major = amount / 100
    return new Intl.NumberFormat('hu-HU', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major)
  }
  if (currency === 'HUF') {
    const formatted = new Intl.NumberFormat('hu-HU', {
      useGrouping: true,
      maximumFractionDigits: 0,
    }).format(amount)
    return `${formatted} Ft`
  }
  return `${amount.toLocaleString('hu-HU')} ${currency}`
}

export function applyListingPercentBump(baseAmount: number, percent: number): number {
  return Math.round(baseAmount * (1 + percent / 100))
}