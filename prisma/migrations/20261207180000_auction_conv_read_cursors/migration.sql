ALTER TABLE "AuctionDirectConversation"
  ADD COLUMN IF NOT EXISTS "buyerLastReadAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "sellerLastReadAt" TIMESTAMP(3);