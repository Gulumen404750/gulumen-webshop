import { auctionOrderPageUrl } from '@/lib/auction-receipt-payout'

export function auctionListingAbsoluteUrl(listingId: string): string {
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    'https://www.gulumen.com'
  ).replace(/\/$/, '')
  return `${base}/auction/${listingId}`
}

export function buildAuctionOutbidEmail(params: {
  listingTitle: string
  listingId: string
}): { subject: string; html: string; text: string } {
  const url = auctionListingAbsoluteUrl(params.listingId)
  const title = params.listingTitle.trim() || 'Aukció'
  const subject = `Túllicitáltak: ${title}`
  const text = `Szia!

Túllicitáltak a következő aukción: „${title}”.

Nézd meg és licitálj újra: ${url}

— Gulumen Aukció`
  const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;line-height:1.5;color:#111">
<p>Szia!</p>
<p>Túllicitáltak a következő aukción: <strong>${escapeHtml(title)}</strong>.</p>
<p><a href="${escapeAttr(url)}">Megnyitás a Gulumen Aukción</a></p>
<p style="color:#666;font-size:13px">— Gulumen Aukció</p>
</body></html>`
  return { subject, html, text }
}

export function buildAuctionEndingFavoriteEmail(params: {
  listingTitle: string
  listingId: string
  endsAt: Date
}): { subject: string; html: string; text: string } {
  const url = auctionListingAbsoluteUrl(params.listingId)
  const title = params.listingTitle.trim() || 'Aukció'
  const when = params.endsAt.toLocaleString('hu-HU', { timeZone: 'Europe/Budapest' })
  const subject = `Hamarosan lejár a kedvenced: ${title}`
  const text = `Szia!

Az egyik kedvenc aukciód hamarosan lejár (kb. 1 óra múlva): „${title}”.
Lejárat: ${when}

Megnézem: ${url}

— Gulumen Aukció`
  const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;line-height:1.5;color:#111">
<p>Szia!</p>
<p>Az egyik <strong>kedvenc aukciód</strong> hamarosan lejár (kb. 1 óra múlva): <strong>${escapeHtml(title)}</strong>.</p>
<p>Lejárat: ${escapeHtml(when)}</p>
<p><a href="${escapeAttr(url)}">Megnyitás a Gulumen Aukción</a></p>
<p style="color:#666;font-size:13px">— Gulumen Aukció</p>
</body></html>`
  return { subject, html, text }
}

export function buildAuctionDeliveryReceiptEmail(params: {
  listingTitle: string
  orderId: string
  deadlineLabel: string
  baseUrl: string
}): { subject: string; html: string; text: string } {
  const url = auctionOrderPageUrl(params.orderId, params.baseUrl)
  const title = params.listingTitle.trim() || 'Aukciós rendelés'
  const subject = `Megérkezett a csomagod: ${title}`
  const text = `Szia!

A futár vagy a rendszer igazolta, hogy a csomagod kézbesítve lett: „${title}”.

A rendelésed: ${url}
Bejelentkezés után két lehetőséged van: „Megkaptam, rendben van” vagy „Problémát jelentek”.
A link megnyitása önmagában nem igazol átvételt és nem indít kifizetést.

Ha nem jelzel, a rendelés ${params.deadlineLabel} után automatikusan lezárul, és az eladó kifizetése csak akkor indulhat, ha a rendelés fizetett és nincs nyitott vita.
Igazolt kézbesítés nélkül automatikus kifizetés nincs.

— Gulumen Aukció`
  const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;line-height:1.5;color:#111">
<p>Szia!</p>
<p>A futár vagy a rendszer igazolta, hogy a csomagod kézbesítve lett: <strong>${escapeHtml(title)}</strong>.</p>
<p><a href="${escapeAttr(url)}">Rendelés megnyitása bejelentkezés után</a></p>
<p>A linken két lehetőség van: <strong>Megkaptam, rendben van</strong> vagy <strong>Problémát jelentek</strong>. A link megnyitása nem igazol átvételt.</p>
<p>Ha nem jelzel, a rendelés <strong>${escapeHtml(params.deadlineLabel)}</strong> után automatikusan lezárul. Az eladó kifizetése csak fizetett rendelésnél és nyitott vita nélkül indulhat. Igazolt kézbesítés nélkül automatikus kifizetés nincs.</p>
<p style="color:#666;font-size:13px">— Gulumen Aukció</p>
</body></html>`
  return { subject, html, text }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, '&#39;')
}