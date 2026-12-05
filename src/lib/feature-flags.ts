/**
 * Éles fokozatos bevezetés – env + opcionális Setting tábla (később).
 * Production alapértelmezés: aukció nyilvánosan ZÁRVA, amíg AUCTION_PUBLIC_ENABLED=true.
 */

import {
  isCryptoCheckoutPreviewEnabled,
  isCryptoPaymentsLiveEnabled,
} from '@/lib/crypto-payments/feature'
import { isAuctionPublicBetaEnabled } from '@/lib/auction-beta'

export type FeatureFlagSnapshot = {
  auctionPublic: boolean
  auctionPublicBeta: boolean
  auctionStaffPreview: boolean
  shopChannelSwitcher: boolean
  cryptoCheckoutPreview: boolean
  cryptoPaymentsLive: boolean
}

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'yes') return true
  if (raw === 'false' || raw === '0' || raw === 'no') return false
  return defaultValue
}

/** Alias – nyilvános aukció UI. */
export function auctionPublicOpen(): boolean {
  return isAuctionPublicEnabled()
}

/** Nyilvános aukciós piactér (licit, feltöltés, katalógus valós adattal). */
export function isAuctionPublicEnabled(): boolean {
  if (isAuctionPublicBetaEnabled()) return true
  if (process.env.NODE_ENV !== 'production') {
    return envBool('AUCTION_PUBLIC_ENABLED', true)
  }
  return envBool('AUCTION_PUBLIC_ENABLED', false)
}

/** Admin / staff belső előnézet élesben is, ha a nyilvános aukció ki van kapcsolva. */
export function isAuctionStaffPreviewEnabled(): boolean {
  return envBool('AUCTION_STAFF_PREVIEW', true)
}

/** Shop ↔ Auction váltó (élesben alapból be). */
export function isShopChannelSwitcherEnabled(): boolean {
  return envBool('SHOP_CHANNEL_SWITCHER_ENABLED', true)
}

export function getFeatureFlagSnapshot(): FeatureFlagSnapshot {
  return {
    auctionPublic: isAuctionPublicEnabled(),
    auctionPublicBeta: isAuctionPublicBetaEnabled(),
    auctionStaffPreview: isAuctionStaffPreviewEnabled(),
    shopChannelSwitcher: isShopChannelSwitcherEnabled(),
    cryptoCheckoutPreview: isCryptoCheckoutPreviewEnabled(),
    cryptoPaymentsLive: isCryptoPaymentsLiveEnabled(),
  }
}