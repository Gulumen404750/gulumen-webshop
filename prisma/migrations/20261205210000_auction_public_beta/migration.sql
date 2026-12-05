-- AlterTable
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "isBetaTest" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "AuctionBid" ADD COLUMN IF NOT EXISTS "isBetaTest" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "AuctionOrder" ADD COLUMN IF NOT EXISTS "isBetaTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AuctionOrder" ADD COLUMN IF NOT EXISTS "paymentProvider" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuctionOrder_isBetaTest_idx" ON "AuctionOrder"("isBetaTest");

-- CreateTable
CREATE TABLE IF NOT EXISTS "AuctionBetaFeedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'feedback',
    "message" TEXT NOT NULL,
    "screenshotUrl" TEXT,
    "pageUrl" TEXT,
    "locale" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuctionBetaFeedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AuctionBetaFeedback_status_createdAt_idx" ON "AuctionBetaFeedback"("status", "createdAt");

-- CreateTable
CREATE TABLE IF NOT EXISTS "AuctionBetaResetAudit" (
    "id" TEXT NOT NULL,
    "adminUsername" TEXT,
    "backupAck" BOOLEAN NOT NULL DEFAULT false,
    "counts" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuctionBetaResetAudit_pkey" PRIMARY KEY ("id")
);