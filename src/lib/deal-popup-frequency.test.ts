import { describe, expect, it } from 'vitest'
import {
  DEAL_POPUP_COOLDOWN_MS,
  DEAL_POPUP_SHOWN_AT_KEY,
  DEAL_POPUP_LEGACY_CLOSED_KEY,
  isDealPopupClosedInSession,
  isDealPopupWithinCooldown,
  markDealPopupShown,
  parseDealPopupShownAt,
  readDealPopupShownAt,
  type DealPopupStampStore,
} from '@/lib/deal-popup-frequency'

function memoryStore(initial?: string): DealPopupStampStore & { data: Record<string, string> } {
  const data: Record<string, string> = {}
  if (initial != null) data[DEAL_POPUP_SHOWN_AT_KEY] = initial
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key, value) {
      data[key] = value
    },
  }
}

describe('deal popup 24h frequency', () => {
  const now = Date.parse('2026-12-08T10:00:00.000Z')

  it('treats a missing or invalid stamp as no cooldown', () => {
    expect(parseDealPopupShownAt(null)).toBeNull()
    expect(parseDealPopupShownAt('')).toBeNull()
    expect(parseDealPopupShownAt('true')).toBeNull()
    expect(isDealPopupWithinCooldown(null, now)).toBe(false)
  })

  it('blocks automatic display until 24 hours after the first appearance', () => {
    expect(isDealPopupWithinCooldown(now, now)).toBe(true)
    expect(isDealPopupWithinCooldown(now - DEAL_POPUP_COOLDOWN_MS + 1, now)).toBe(true)
    expect(isDealPopupWithinCooldown(now - DEAL_POPUP_COOLDOWN_MS, now)).toBe(false)
    expect(isDealPopupWithinCooldown(now - DEAL_POPUP_COOLDOWN_MS - 1, now)).toBe(false)
  })

  it('keeps the first appearance time inside the window', () => {
    const store = memoryStore()
    markDealPopupShown(store, now)
    markDealPopupShown(store, now + 60_000)
    expect(readDealPopupShownAt(store)).toBe(now)
    expect(store.data[DEAL_POPUP_SHOWN_AT_KEY]).toBe(String(now))
  })

  it('starts a new window after 24 hours', () => {
    const first = now - DEAL_POPUP_COOLDOWN_MS
    const store = memoryStore(String(first))
    expect(isDealPopupWithinCooldown(readDealPopupShownAt(store), now)).toBe(false)
    markDealPopupShown(store, now)
    expect(readDealPopupShownAt(store)).toBe(now)
  })

  it('honors the legacy session dismiss flag used by the browser tests', () => {
    expect(isDealPopupClosedInSession({ getItem: () => 'true' })).toBe(true)
    expect(isDealPopupClosedInSession({ getItem: (key) => (key === DEAL_POPUP_LEGACY_CLOSED_KEY ? 'true' : null) })).toBe(true)
    expect(isDealPopupClosedInSession({ getItem: () => null })).toBe(false)
  })

  it('survives a storage read error without throwing', () => {
    const store: DealPopupStampStore = {
      getItem() {
        throw new Error('denied')
      },
      setItem() {
        throw new Error('denied')
      },
    }
    expect(readDealPopupShownAt(store)).toBeNull()
    expect(() => markDealPopupShown(store, now)).not.toThrow()
  })
})
