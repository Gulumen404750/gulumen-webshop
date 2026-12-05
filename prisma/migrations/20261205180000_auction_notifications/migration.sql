-- CreateTable
CREATE TABLE "AuctionNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "listingId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuctionNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuctionNotification_userId_createdAt_idx" ON "AuctionNotification"("userId", "createdAt");
CREATE INDEX "AuctionNotification_userId_readAt_idx" ON "AuctionNotification"("userId", "readAt");

ALTER TABLE "AuctionNotification" ADD CONSTRAINT "AuctionNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;