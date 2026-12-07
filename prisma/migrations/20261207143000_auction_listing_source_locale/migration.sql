ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "sourceLocale" TEXT NOT NULL DEFAULT 'hu';
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "translationFingerprint" TEXT;