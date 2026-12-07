'use client'

import {
  decryptAuctionMessagePayload,
  deriveAuctionMessagingAesKey,
  encryptAuctionMessagePayload,
  generateAuctionMessagingKeyPair,
  importAuctionMessagingPrivateKey,
  importAuctionMessagingPublicKey,
} from '@/lib/auction-messaging-crypto'

const PRIV_STORAGE = 'gulumen-auction-msg-priv-jwk'
const PUB_STORAGE = 'gulumen-auction-msg-pub-jwk'

export async function isAuctionMessagingAvailableClient(): Promise<boolean> {
  try {
    const res = await fetch('/api/build-info', { cache: 'no-store' })
    if (!res.ok) return false
    const data = (await res.json()) as { auctionMessaging?: { live?: boolean } }
    return data.auctionMessaging?.live === true
  } catch {
    return false
  }
}

export async function ensureAuctionMessagingKeysPublished(): Promise<void> {
  let publicKeyJwk: JsonWebKey
  let privJwk: JsonWebKey

  const privRaw = localStorage.getItem(PRIV_STORAGE)
  const pubRaw = localStorage.getItem(PUB_STORAGE)
  if (privRaw && pubRaw) {
    privJwk = JSON.parse(privRaw) as JsonWebKey
    publicKeyJwk = JSON.parse(pubRaw) as JsonWebKey
  } else {
    const pair = await generateAuctionMessagingKeyPair()
    publicKeyJwk = pair.publicKeyJwk
    privJwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
    localStorage.setItem(PRIV_STORAGE, JSON.stringify(privJwk))
    localStorage.setItem(PUB_STORAGE, JSON.stringify(publicKeyJwk))
  }

  const pubRes = await fetch('/api/me/auction/messaging/keys', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ publicKeyJwk }),
  })
  if (!pubRes.ok) throw new Error('key_publish_failed')
}

async function loadMyPrivateKey(): Promise<CryptoKey> {
  const raw = localStorage.getItem(PRIV_STORAGE)
  if (!raw) throw new Error('no_local_keys')
  return importAuctionMessagingPrivateKey(JSON.parse(raw) as JsonWebKey)
}

export async function fetchCounterpartyPublicKey(
  userId: string,
  sellerProfileId?: string
): Promise<JsonWebKey> {
  const q = sellerProfileId ? `?sellerProfileId=${encodeURIComponent(sellerProfileId)}` : ''
  const res = await fetch(`/api/me/auction/messaging/keys/${userId}${q}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'key_fetch_failed')
  return data.publicKeyJwk as JsonWebKey
}

export async function encryptForUser(
  recipientUserId: string,
  plaintext: string,
  opts?: { sellerProfileId?: string }
): Promise<{ ciphertext: string; iv: string }> {
  const priv = await loadMyPrivateKey()
  const pubJwk = await fetchCounterpartyPublicKey(recipientUserId, opts?.sellerProfileId)
  const pub = await importAuctionMessagingPublicKey(pubJwk)
  const aes = await deriveAuctionMessagingAesKey(priv, pub)
  const enc = await encryptAuctionMessagePayload(aes, plaintext)
  return { ciphertext: enc.ciphertextBase64, iv: enc.ivBase64 }
}

export async function decryptFromUser(
  senderUserId: string,
  ciphertext: string,
  iv: string
): Promise<string> {
  const priv = await loadMyPrivateKey()
  const pubJwk = await fetchCounterpartyPublicKey(senderUserId)
  const pub = await importAuctionMessagingPublicKey(pubJwk)
  const aes = await deriveAuctionMessagingAesKey(priv, pub)
  return decryptAuctionMessagePayload(aes, ciphertext, iv)
}