/**
 * #206 kétfiókos élő licit labor – teszteladó + 2 vevő + 1000 Ft / 100 Ft lépcső aukció.
 * ALLOW_QA_LIVE_BID_LAB=1 DATABASE_URL=postgresql://...gulumen_qa_lab npx tsx scripts/qa-live-bid-lab-reset.ts
 */
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { assertQaLiveBidLabDatabase } from '../src/lib/qa-live-bid-lab-guard'
import { QA_LAB_EMAILS } from '../src/lib/qa-live-bid-lab-constants'

const QA_LAB_PASSWORD = process.env.QA_LAB_PASSWORD ?? 'TestPassword123!'
import { AI_TRAINING_POLICY_VERSION, buildConsentSnapshot } from '../src/lib/gulumen-ai/training-consent'

const prisma = new PrismaClient()

async function deleteLabUsers() {
  const emails = Object.values(QA_LAB_EMAILS)
  const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } })
  const userIds = users.map((u) => u.id)
  if (userIds.length === 0) return

  const listings = await prisma.auctionListing.findMany({
    where: { seller: { userId: { in: userIds } } },
    select: { id: true },
  })
  const listingIds = listings.map((l) => l.id)

  if (listingIds.length > 0) {
    await prisma.auctionBid.deleteMany({ where: { listingId: { in: listingIds } } })
    await prisma.auctionAutoBid.deleteMany({ where: { listingId: { in: listingIds } } })
    await prisma.auctionNotification.deleteMany({ where: { listingId: { in: listingIds } } })
    await prisma.auctionListing.deleteMany({ where: { id: { in: listingIds } } })
  }

  await prisma.sellerProfile.deleteMany({ where: { userId: { in: userIds } } })
  await prisma.user.deleteMany({ where: { id: { in: userIds } } })
}

async function main() {
  assertQaLiveBidLabDatabase()

  await deleteLabUsers()

  const passwordHash = await bcrypt.hash(QA_LAB_PASSWORD, 12)

  const sellerUser = await prisma.user.create({
    data: {
      email: QA_LAB_EMAILS.seller,
      name: 'TESZT Eladó Labor',
      passwordHash,
    },
  })
  const sellerProfile = await prisma.sellerProfile.create({
    data: {
      userId: sellerUser.id,
      displayName: '【TESZT】#206 labor eladó',
      sellerType: 'private',
      verified: true,
    },
  })

  const snapshot = buildConsentSnapshot(AI_TRAINING_POLICY_VERSION)
  for (const email of [QA_LAB_EMAILS.buyerA, QA_LAB_EMAILS.buyerB]) {
    const buyer = await prisma.user.create({
      data: {
        email,
        name: email.includes('buyer-a') ? 'TESZT Vevő A' : 'TESZT Vevő B',
        passwordHash,
      },
    })
    await prisma.gulumenAiTrainingConsent.create({
      data: {
        userId: buyer.id,
        status: 'declined',
        policyVersion: AI_TRAINING_POLICY_VERSION,
        permittedPurposes: snapshot.purposes,
        declinedAt: new Date(),
      },
    })
  }

  const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const listing = await prisma.auctionListing.create({
    data: {
      sellerProfileId: sellerProfile.id,
      title: '【TESZT】#206 élő licit labor – 1000 Ft induló, 100 Ft lépcső',
      description:
        'Automatizált QA labor listing. Nem éles adat. Visszaállítás: npm run qa:live-bid-lab:reset',
      coverImage: '/img/beszerzes-1.png',
      images: ['/img/beszerzes-1.png'],
      category: 'Teszt',
      startPriceHuf: 1000,
      currentPriceHuf: 0,
      bidIncrementHuf: 100,
      currency: 'HUF',
      status: 'active',
      saleMode: 'auction',
      isBetaTest: true,
      endsAt,
      version: 0,
    },
  })

  const state = {
    listingId: listing.id,
    auctionUrlPath: `/auction/${listing.id}`,
    emails: QA_LAB_EMAILS,
    password: QA_LAB_PASSWORD,
    startPriceHuf: 1000,
    bidIncrementHuf: 100,
    resetAt: new Date().toISOString(),
  }

  const outDir = join(process.cwd(), 'qa-live-bid-lab')
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'state.json'), JSON.stringify(state, null, 2))

  console.log('[qa-live-bid-lab] reset OK')
  console.log(JSON.stringify(state, null, 2))
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())