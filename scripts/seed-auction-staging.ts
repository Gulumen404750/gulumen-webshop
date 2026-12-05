/**
 * Staging / lokális teszt aukciók (≥30 tétel, több eladó).
 * SOHA ne futtasd éles DATABASE_URL-lel production NODE_ENV mellett.
 *
 * STAGING_AUCTION_SEED=1 DATABASE_URL=... npx tsx scripts/seed-auction-staging.ts
 */
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const IMAGES = [
  '/img/beszerzes-1.png',
  '/img/beszerzes-2.png',
  '/img/beszerzes-3.png',
  '/img/beszerzes-4.png',
  '/img/beszerzes-pled-1.png',
  '/img/beszerzes-pled-2.png',
  '/img/3d-szalveta-tarto.png',
  '/img/3d-noveny-kotozo.png',
]

type SeedRow = {
  title: string
  category: string
  subcategory?: string
  sellerIndex: number
  startPriceHuf: number
  days: number
}

const SELLERS = [
  { email: 'staging-seller-1@gulumen.test', name: 'Teszt Eladó 1', display: 'Péter Shoes' },
  { email: 'staging-seller-2@gulumen.test', name: 'Teszt Eladó 2', display: 'Anna Fashion' },
  { email: 'staging-seller-3@gulumen.test', name: 'Teszt Eladó 3', display: 'Tech Hub Kft.' },
  { email: 'staging-seller-4@gulumen.test', name: 'Teszt Eladó 4', display: 'Maker 3D Studio' },
]

const BUYERS = [
  { email: 'staging-buyer-1@gulumen.test', name: 'Teszt Vevő 1' },
  { email: 'staging-buyer-2@gulumen.test', name: 'Teszt Vevő 2' },
  { email: 'staging-buyer-3@gulumen.test', name: 'Teszt Vevő 3' },
]

const ROWS: SeedRow[] = [
  { title: 'Férfi bőr Oxford cipő 43', category: 'Cipő', subcategory: 'Férfi', sellerIndex: 0, startPriceHuf: 12000, days: 5 },
  { title: 'Női elegáns bokacsizma 38', category: 'Cipő', subcategory: 'Női', sellerIndex: 0, startPriceHuf: 15000, days: 4 },
  { title: 'Gyerek vízálló csizma 32', category: 'Cipő', subcategory: 'Gyerek', sellerIndex: 0, startPriceHuf: 4500, days: 6 },
  { title: 'Futócipő mesh 42', category: 'Cipő', subcategory: 'Férfi', sellerIndex: 0, startPriceHuf: 9000, days: 3 },
  { title: 'Merinó gyapjú pulóver M', category: 'Ruházat', sellerIndex: 1, startPriceHuf: 8000, days: 7 },
  { title: 'Női télikabát 40', category: 'Ruházat', sellerIndex: 1, startPriceHuf: 18000, days: 5 },
  { title: 'Gyerek melegítő szett 128', category: 'Ruházat', subcategory: 'Gyerek', sellerIndex: 1, startPriceHuf: 5500, days: 4 },
  { title: 'Farmert nadrág 32/32', category: 'Ruházat', sellerIndex: 1, startPriceHuf: 6000, days: 8 },
  { title: 'Bluetooth fejhallgató ANC', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 22000, days: 3 },
  { title: 'Okosóra + töltő', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 35000, days: 6 },
  { title: 'Hordozható projektor', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 45000, days: 5 },
  { title: 'Gaming egér RGB', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 7500, days: 4 },
  { title: 'Álló porszívó szűrővel', category: 'Háztartás', sellerIndex: 2, startPriceHuf: 28000, days: 7 },
  { title: 'Robotporszívó (jó állapot)', category: 'Háztartás', sellerIndex: 2, startPriceHuf: 42000, days: 6 },
  { title: 'Kerámia edénykészlet', category: 'Háztartás', sellerIndex: 2, startPriceHuf: 11000, days: 5 },
  { title: 'Akku csavarbehajtó készlet', category: 'Szerszám', sellerIndex: 2, startPriceHuf: 19000, days: 4 },
  { title: 'Multiszerszám láda', category: 'Szerszám', sellerIndex: 2, startPriceHuf: 24000, days: 8 },
  { title: '3D nyomtatott szalvétatartó', category: '3D nyomtatás', sellerIndex: 3, startPriceHuf: 3500, days: 3 },
  { title: '3D növénykötező szett', category: '3D nyomtatás', sellerIndex: 3, startPriceHuf: 2800, days: 4 },
  { title: '3D asztali rendező', category: '3D nyomtatás', sellerIndex: 3, startPriceHuf: 4200, days: 5 },
  { title: 'Vintage bőr térdcsizma 41', category: 'Cipő', sellerIndex: 0, startPriceHuf: 25000, days: 9 },
  { title: 'Limitált sneaker 44', category: 'Cipő', sellerIndex: 0, startPriceHuf: 55000, days: 2 },
  { title: 'Selyem sál', category: 'Ruházat', sellerIndex: 1, startPriceHuf: 9500, days: 6 },
  { title: 'Gyerek hátizsák óvodás', category: 'Ruházat', subcategory: 'Gyerek', sellerIndex: 1, startPriceHuf: 4000, days: 5 },
  { title: 'Retro kamera működő', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 32000, days: 7 },
  { title: 'Mechanikus billentyűzet', category: 'Elektronika', sellerIndex: 2, startPriceHuf: 16000, days: 4 },
  { title: 'Design asztali lámpa', category: 'Háztartás', sellerIndex: 2, startPriceHuf: 14000, days: 6 },
  { title: 'Kerti olló prémium', category: 'Szerszám', sellerIndex: 2, startPriceHuf: 8500, days: 5 },
  { title: '3D telefontartó autóhoz', category: '3D nyomtatás', sellerIndex: 3, startPriceHuf: 2200, days: 3 },
  { title: 'Antik sakk készlet', category: 'Gyűjtemény', sellerIndex: 3, startPriceHuf: 17000, days: 10 },
  { title: 'Babaház bútorokkal', category: 'Gyerek', sellerIndex: 1, startPriceHuf: 13000, days: 8 },
  { title: 'Úszószemüveg + sapka', category: 'Sport', sellerIndex: 1, startPriceHuf: 3500, days: 4 },
]

async function ensureSeller(index: number) {
  const s = SELLERS[index]!
  const user = await prisma.user.upsert({
    where: { email: s.email },
    create: { email: s.email, name: s.name, passwordHash: 'staging-not-login' },
    update: {},
  })
  return prisma.sellerProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, displayName: s.display, sellerType: 'private', verified: true },
    update: { displayName: s.display },
  })
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Staging seed tiltott NODE_ENV=production mellett.')
  }
  if (process.env.STAGING_AUCTION_SEED !== '1') {
    throw new Error('Állítsd be: STAGING_AUCTION_SEED=1')
  }
  const dbUrl = process.env.DATABASE_URL ?? ''
  if (dbUrl && /railway\.app/i.test(dbUrl) && !/staging/i.test(dbUrl) && process.env.ALLOW_PROD_DB_SEED !== '1') {
    throw new Error('Éles-szerű DATABASE_URL — csak staging DB, vagy ALLOW_PROD_DB_SEED=1 (nem ajánlott).')
  }

  const sellerProfiles = []
  for (let i = 0; i < SELLERS.length; i++) {
    sellerProfiles.push(await ensureSeller(i))
  }

  for (const b of BUYERS) {
    await prisma.user.upsert({
      where: { email: b.email },
      create: { email: b.email, name: b.name, passwordHash: 'staging-not-login' },
      update: {},
    })
  }

  let created = 0
  for (let i = 0; i < ROWS.length; i++) {
    const row = ROWS[i]!
    const seller = sellerProfiles[row.sellerIndex]!
    const existing = await prisma.auctionListing.findFirst({
      where: { sellerProfileId: seller.id, title: row.title },
    })
    if (existing) continue

    const cover = IMAGES[i % IMAGES.length]!
    await prisma.auctionListing.create({
      data: {
        sellerProfileId: seller.id,
        title: row.title,
        description: `Staging teszt aukció — ${row.title}. Kizárólag QA célra.`,
        category: row.category,
        subcategory: row.subcategory ?? null,
        startPriceHuf: row.startPriceHuf,
        currentPriceHuf: 0,
        status: 'active',
        endsAt: new Date(Date.now() + row.days * 24 * 60 * 60 * 1000),
        coverImage: cover,
        images: [cover, IMAGES[(i + 2) % IMAGES.length]!],
        listingKind: 'user',
        conditionLabel: 'Használt, jó állapot',
      },
    })
    created += 1
  }

  console.log(`Staging auction seed kész: ${created} új hirdetés (${ROWS.length} összesen a listában).`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())