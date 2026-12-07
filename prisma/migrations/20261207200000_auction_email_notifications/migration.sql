ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "auctionEmailOutbidEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "auctionEmailEndingFavoriteEnabled" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User"
SET "emailVerifiedAt" = "createdAt"
WHERE "emailVerifiedAt" IS NULL AND "email" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "AuctionEmailDelivery" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "referenceKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuctionEmailDelivery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionEmailDelivery_userId_kind_referenceKey_key"
  ON "AuctionEmailDelivery"("userId", "kind", "referenceKey");

CREATE INDEX IF NOT EXISTS "AuctionEmailDelivery_listingId_idx"
  ON "AuctionEmailDelivery"("listingId");

ALTER TABLE "AuctionEmailDelivery" ADD CONSTRAINT "AuctionEmailDelivery_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;