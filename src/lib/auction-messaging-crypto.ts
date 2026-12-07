/**
 * Aukciós privát üzenet – ECDH P-256 + AES-GCM (Web Crypto).
 * A szerver csak ciphertextet tárol; a privát kulcs nem hagyja el a kliens gépet.
 */

export type AuctionMessagingKeyPair = {
  publicKeyJwk: JsonWebKey
  privateKey: CryptoKey
}

function cryptoApi(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto
  }
  throw new Error('webcrypto_unavailable')
}

export async function generateAuctionMessagingKeyPair(): Promise<AuctionMessagingKeyPair> {
  const keyPair = await cryptoApi().subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  )
  const publicKeyJwk = await cryptoApi().subtle.exportKey('jwk', keyPair.publicKey)
  return { publicKeyJwk, privateKey: keyPair.privateKey }
}

export async function importAuctionMessagingPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return cryptoApi().subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, [])
}

export async function importAuctionMessagingPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return cryptoApi().subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveKey',
  ])
}

export async function deriveAuctionMessagingAesKey(
  privateKey: CryptoKey,
  theirPublicKey: CryptoKey
): Promise<CryptoKey> {
  return cryptoApi().subtle.deriveKey(
    { name: 'ECDH', public: theirPublicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptAuctionMessagePayload(
  aesKey: CryptoKey,
  plaintextUtf8: string
): Promise<{ ciphertextBase64: string; ivBase64: string }> {
  const iv = cryptoApi().getRandomValues(new Uint8Array(12))
  const encoded = new TextEncoder().encode(plaintextUtf8)
  const cipher = await cryptoApi().subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded)
  return {
    ciphertextBase64: bufferToBase64(cipher),
    ivBase64: bufferToBase64(iv.buffer),
  }
}

export async function decryptAuctionMessagePayload(
  aesKey: CryptoKey,
  ciphertextBase64: string,
  ivBase64: string
): Promise<string> {
  const iv = base64ToBuffer(ivBase64)
  const ciphertext = base64ToBuffer(ciphertextBase64)
  const plain = await cryptoApi().subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, aesKey, ciphertext)
  return new TextDecoder().decode(plain)
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ToBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

/** CI / élesítés előtt – ha ez false, az üzenetküldés nem kapcsolható be. */
export async function verifyAuctionMessagingCryptoSelfTest(): Promise<boolean> {
  try {
    const alice = await generateAuctionMessagingKeyPair()
    const bob = await generateAuctionMessagingKeyPair()
    const alicePub = await importAuctionMessagingPublicKey(alice.publicKeyJwk)
    const bobPub = await importAuctionMessagingPublicKey(bob.publicKeyJwk)
    const kAlice = await deriveAuctionMessagingAesKey(alice.privateKey, bobPub)
    const kBob = await deriveAuctionMessagingAesKey(bob.privateKey, alicePub)
    const sample = 'Gulumen auction E2E self-test'
    const enc = await encryptAuctionMessagePayload(kAlice, sample)
    const dec = await decryptAuctionMessagePayload(kBob, enc.ciphertextBase64, enc.ivBase64)
    return dec === sample
  } catch {
    return false
  }
}

let selfTestCached: boolean | null = null

export async function isAuctionMessagingCryptoVerified(): Promise<boolean> {
  if (selfTestCached != null) return selfTestCached
  selfTestCached = await verifyAuctionMessagingCryptoSelfTest()
  return selfTestCached
}