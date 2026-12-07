ALTER TABLE "AuctionDirectConversation"
  ADD COLUMN IF NOT EXISTS "contextListingId" TEXT,
  ADD COLUMN IF NOT EXISTS "contextListingTitle" TEXT;

CREATE INDEX IF NOT EXISTS "AuctionDirectConversation_contextListingId_idx"
  ON "AuctionDirectConversation"("contextListingId");