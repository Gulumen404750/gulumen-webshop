-- Additive only. Does not rewrite earlier applied migrations.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerificationTokenHash" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerificationExpiresAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "User_emailVerificationTokenHash_key" ON "User"("emailVerificationTokenHash");

ALTER TABLE "MarketingConsent" ADD COLUMN IF NOT EXISTS "confirmTokenHash" TEXT;
ALTER TABLE "MarketingConsent" ADD COLUMN IF NOT EXISTS "confirmTokenExpiresAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "MarketingConsent_confirmTokenHash_key" ON "MarketingConsent"("confirmTokenHash");

ALTER TABLE "PaymentTransaction" ADD COLUMN IF NOT EXISTS "checkoutSessionId" TEXT;
ALTER TABLE "PaymentTransaction" ADD COLUMN IF NOT EXISTS "checkoutUrl" TEXT;
CREATE INDEX IF NOT EXISTS "PaymentTransaction_checkoutSessionId_idx" ON "PaymentTransaction"("checkoutSessionId");
