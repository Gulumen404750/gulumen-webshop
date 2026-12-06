/** Lépés szinkron a URL-lel, hogy a böngésző Vissza lépések között maradjon. */
export const AUCTION_WIZARD_STEP_QUERY = 'step'

export function wizardStepFromSearch(search: string): number {
  const params = new URLSearchParams(search)
  const raw = params.get(AUCTION_WIZARD_STEP_QUERY)
  if (raw === null || raw === '') return 0
  const n = Number(raw)
  if (!Number.isFinite(n)) return 0
  return Math.min(4, Math.max(0, Math.floor(n)))
}

export function writeWizardStepUrl(step: number, mode: 'push' | 'replace'): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  /** Egyszeri ?new=1 ne maradjon a history-ban – frissítéskor ne nullázza újra a piszkozatot. */
  url.searchParams.delete('new')
  if (step <= 0) url.searchParams.delete(AUCTION_WIZARD_STEP_QUERY)
  else url.searchParams.set(AUCTION_WIZARD_STEP_QUERY, String(step))
  const href = `${url.pathname}${url.search}${url.hash}`
  if (mode === 'push') window.history.pushState({ auctionWizardStep: step }, '', href)
  else window.history.replaceState({ auctionWizardStep: step }, '', href)
}