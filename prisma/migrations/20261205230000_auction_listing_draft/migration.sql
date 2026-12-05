CREATE TABLE IF NOT EXISTS "AuctionListingDraft" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "coverImageUrl" TEXT,
    "lastStep" INTEGER NOT NULL DEFAULT 0,
    "completionPercent" INTEGER NOT NULL DEFAULT 0,
    "imageCount" INTEGER NOT NULL DEFAULT 0,
    "imageFingerprint" TEXT,
    "payload" JSONB NOT NULL,
    "publishedListingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionListingDraft_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionListingDraft_publishedListingId_key" ON "AuctionListingDraft"("publishedListingId");
CREATE INDEX IF NOT EXISTS "AuctionListingDraft_userId_updatedAt_idx" ON "AuctionListingDraft"("userId", "updatedAt");

ALTER TABLE "AuctionListingDraft" ADD CONSTRAINT "AuctionListingDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;