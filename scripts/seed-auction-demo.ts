/**
 * Lokális / staging demo aukciók (≥20 tétel). NEM futtatható éles NODE_ENV=production alatt.
 *
 * ALLOW_AUCTION_DEMO_SEED=1 npx tsx scripts/seed-auction-demo.ts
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

const CATEGORIES = ['Ruházat', 'Cipő', 'Elektronika', 'Otthon', 'Sport', 'Gyűjtemény'] as const

const TITLES = [
  'Vintage bőr térdcsizma',
  'Limitált sneaker – 42-es',
  'Bluetooth fejhallgató',
  'Kézzel festett vázakép',
  'Gyerek téli kabát 128',
  'Retro kamera működő állapotban',
  'Design asztali lámpa',
  'Merinó gyapjú pulóver M',
  'Okosóra tokkal együtt',
  'Antik sakk készlet',
  'Futócipő lightly used',
  'Kerámia tál készlet 6 db',
  'Gaming egér RGB',
  'Kasmír sál',
  'Hordozható projektor',
  'Babaház bútorokkal',
  'Úszószemüveg + úszósapka',
  'Bőr övtáska',
  'Mechanikus billentyűzet',
  'Vintage plakát kerettel',
]

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed tiltott production környezetben.')
  }
  if (process.env.ALLOW_AUCTION_DEMO_SEED !== '1') {
    throw new Error('Állítsd be: ALLOW_AUCTION_DEMO_SEED=1')
  }

  const demoEmail = process.env.DEMO_SELLER_EMAIL ?? 'auction-demo-seller@local.test'
  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    create: {
      email: demoEmail,
      name: 'Demo Eladó',
      passwordHash: 'demo-not-login',
    },
    update: {},
  })

  const seller = await prisma.sellerProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, displayName: 'Gulumen Demo Eladó', sellerType: 'private', verified: true },
    update: { displayName: 'Gulumen Demo Eladó' },
  })

  let created = 0
  for (let i = 0; i < TITLES.length; i++) {
    const title = TITLES[i]!
    const existing = await prisma.auctionListing.findFirst({
      where: { sellerProfileId: seller.id, title },
    })
    if (existing) continue

    const days = 3 + (i % 10)
    const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    const cover = IMAGES[i % IMAGES.length]!
    const category = CATEGORIES[i % CATEGORIES.length]!

    await prisma.auctionListing.create({
      data: {
        sellerProfileId: seller.id,
        title,
        description: `Prémium demo aukció – ${title}. Kiváló állapot, gyors szállítás.`,
        category,
        brand: i % 2 === 0 ? 'Gulumen pick' : 'Magánszemély',
        conditionLabel: i % 3 === 0 ? 'Újszerű' : 'Használt, jó állapot',
        startPriceHuf: 1000 + i * 500,
        currentPriceHuf: i % 4 === 0 ? 1000 + i * 500 : 0,
        status: 'active',
        endsAt,
        coverImage: cover,
        images: [cover, IMAGES[(i + 1) % IMAGES.length]!],
        listingKind: i % 7 === 0 ? 'official' : 'user',
      },
    })
    created++
  }

  console.log(`Demo seed kész: ${created} új aukció, összesen cél ~${TITLES.length} demo tétel.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())