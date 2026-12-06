-- Aukció vs fix áras eladás (meglévő sorok: auction).
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "saleMode" TEXT NOT NULL DEFAULT 'auction';

CREATE INDEX IF NOT EXISTS "AuctionListing_saleMode_status_idx" ON "AuctionListing"("saleMode", "status");