-- Separate charges and transfers: a vevő fizetése és az eladói továbbítás külön mező.
ALTER TABLE "AuctionOrder" ADD COLUMN "stripePaymentIntentId" TEXT;
ALTER TABLE "AuctionOrder" ADD COLUMN "stripeChargeId" TEXT;
ALTER TABLE "AuctionOrder" ADD COLUMN "chargebackAt" TIMESTAMP(3);
