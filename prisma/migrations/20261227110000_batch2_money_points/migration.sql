-- Additive only. Does not rewrite earlier applied migrations.

ALTER TABLE "UserPointWallet" ADD COLUMN IF NOT EXISTS "pointDebt" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "GiftPointGrant" ADD COLUMN IF NOT EXISTS "expiredAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "GiftPointGrant_expiresAt_remaining_idx" ON "GiftPointGrant"("expiresAt", "remaining");

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "checkoutHoldState" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "rewardsRestored" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shippingCountry" TEXT;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "welcomeCouponHoldGroupId" TEXT;
ALTER TABLE "MarketingConsent" ADD COLUMN IF NOT EXISTS "welcomeCouponHoldGroupId" TEXT;

ALTER TABLE "UserPromoCoupon" ADD COLUMN IF NOT EXISTS "holdGroupId" TEXT;
