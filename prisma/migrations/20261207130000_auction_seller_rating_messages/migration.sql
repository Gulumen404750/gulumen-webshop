-- Átvétel igazolás + rendeléshez kötött értékelés + E2E privát üzenetek (titkosított payload)

ALTER TABLE "AuctionOrder" ADD COLUMN IF NOT EXISTS "buyerConfirmedReceiptAt" TIMESTAMP(3);

DROP INDEX IF EXISTS "SellerRating_listingId_reviewerUserId_key";

DELETE FROM "SellerRating";

ALTER TABLE "SellerRating" ADD COLUMN IF NOT EXISTS "auctionOrderId" TEXT;
ALTER TABLE "SellerRating" ALTER COLUMN "auctionOrderId" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "SellerRating_auctionOrderId_key" ON "SellerRating"("auctionOrderId");

ALTER TABLE "SellerRating" ADD CONSTRAINT "SellerRating_auctionOrderId_fkey"
  FOREIGN KEY ("auctionOrderId") REFERENCES "AuctionOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "AuctionMessagingPublicKey" (
    "userId" TEXT NOT NULL,
    "publicKeyJwk" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuctionMessagingPublicKey_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE IF NOT EXISTS "AuctionDirectConversation" (
    "id" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "sellerUserId" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuctionDirectConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AuctionDirectMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuctionDirectMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionDirectConversation_buyerUserId_sellerUserId_key"
  ON "AuctionDirectConversation"("buyerUserId", "sellerUserId");
CREATE INDEX IF NOT EXISTS "AuctionDirectConversation_sellerUserId_updatedAt_idx"
  ON "AuctionDirectConversation"("sellerUserId", "updatedAt");
CREATE INDEX IF NOT EXISTS "AuctionDirectConversation_buyerUserId_updatedAt_idx"
  ON "AuctionDirectConversation"("buyerUserId", "updatedAt");
CREATE INDEX IF NOT EXISTS "AuctionDirectMessage_conversationId_createdAt_idx"
  ON "AuctionDirectMessage"("conversationId", "createdAt");

ALTER TABLE "AuctionMessagingPublicKey" ADD CONSTRAINT "AuctionMessagingPublicKey_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AuctionDirectConversation" ADD CONSTRAINT "AuctionDirectConversation_buyerUserId_fkey"
  FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionDirectConversation" ADD CONSTRAINT "AuctionDirectConversation_sellerUserId_fkey"
  FOREIGN KEY ("sellerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionDirectConversation" ADD CONSTRAINT "AuctionDirectConversation_sellerProfileId_fkey"
  FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AuctionDirectMessage" ADD CONSTRAINT "AuctionDirectMessage_conversationId_fkey"
  FOREIGN KEY ("conversationId") REFERENCES "AuctionDirectConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionDirectMessage" ADD CONSTRAINT "AuctionDirectMessage_senderUserId_fkey"
  FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;