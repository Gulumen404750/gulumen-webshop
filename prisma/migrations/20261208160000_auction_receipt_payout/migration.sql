-- Igazolt kézbesítés, átvételi döntés és szimulált eladói kifizetés. Meglévő sorok not_due maradnak.
ALTER TABLE "AuctionOrder" ADD COLUMN "deliveredAt" TIMESTAMP(3);
ALTER TABLE "AuctionOrder" ADD COLUMN "receiptDeadlineAt" TIMESTAMP(3);
ALTER TABLE "AuctionOrder" ADD COLUMN "receiptDecision" TEXT;
ALTER TABLE "AuctionOrder" ADD COLUMN "receiptDecidedAt" TIMESTAMP(3);
ALTER TABLE "AuctionOrder" ADD COLUMN "payoutStatus" TEXT NOT NULL DEFAULT 'not_due';
ALTER TABLE "AuctionOrder" ADD COLUMN "payoutReleasedAt" TIMESTAMP(3);
ALTER TABLE "AuctionOrder" ADD COLUMN "payoutReference" TEXT;
