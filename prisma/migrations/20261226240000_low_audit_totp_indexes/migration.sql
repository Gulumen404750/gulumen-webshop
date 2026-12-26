-- Additive only. Does not rewrite earlier applied migrations.

ALTER TABLE "Admin" ADD COLUMN IF NOT EXISTS "lastTotpStep" INTEGER;

CREATE INDEX IF NOT EXISTS "AuctionNotification_listingId_idx" ON "AuctionNotification"("listingId");
