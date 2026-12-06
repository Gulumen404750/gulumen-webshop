/**
 * Nyilvános aukció API + HTTP HEAD: mely /uploads/ kép állítható vissza CDN-ről, melyik hiányzik.
 * Használat: npx tsx scripts/audit-auction-image-urls.ts [--base https://www.gulumen.com]
 */
const base = (process.argv.find((a) => a.startsWith('--base='))?.slice(7) ||
  process.env.AUDIT_BASE_URL ||
  'https://www.gulumen.com').replace(/\/+$/, '')

const cdnHost =
  process.env.NEXT_PUBLIC_BUNNY_CDN_HOST?.trim() ||
  process.env.BUNNY_CDN_HOST?.trim() ||
  'gulumen.b-cdn.net'
const folder = (process.env.BUNNY_STORAGE_PATH || 'products').replace(/^\/+|\/+$/g, '')

async function headOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
    return res.ok
  } catch {
    return false
  }
}

function collectUploadPaths(cover: unknown, images: unknown): string[] {
  const out = new Set<string>()
  const push = (u: unknown) => {
    if (typeof u === 'string' && u.includes('/uploads/')) out.add(u.trim())
  }
  push(cover)
  if (Array.isArray(images)) for (const u of images) push(u)
  return [...out]
}

async function main() {
  const res = await fetch(`${base}/api/auction/listings?limit=200`)
  if (!res.ok) throw new Error(`listings ${res.status}`)
  const data = (await res.json()) as { listings?: Array<Record<string, unknown>> }
  const listings = data.listings ?? []

  type Row = {
    listingId: string
    title: string
    path: string
    appOk: boolean
    cdnOk: boolean
    verdict: 'restore_cdn' | 'reupload_required'
  }
  const rows: Row[] = []

  for (const it of listings) {
    const listingId = String(it.id ?? '')
    const title = String(it.title ?? '')
    for (const path of collectUploadPaths(it.coverImage, it.images)) {
      const filename = path.replace(/^.*\/uploads\//, '')
      const appUrl = `${base}${path.startsWith('/') ? path : `/${path}`}`
      const cdnUrl = `https://${cdnHost.replace(/^https?:\/\//, '')}/${folder}/${filename}`
      const appOk = await headOk(appUrl)
      const cdnOk = await headOk(cdnUrl)
      rows.push({
        listingId,
        title,
        path,
        appOk,
        cdnOk,
        verdict: cdnOk ? 'restore_cdn' : 'reupload_required',
      })
    }
  }

  console.log(JSON.stringify({ base, listings: listings.length, rows }, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})