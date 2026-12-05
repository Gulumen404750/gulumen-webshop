-- CreateTable
CREATE TABLE "CryptoPayoutDestination" (
    "id" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "label" TEXT,
    "minPayoutAmount" DECIMAL(38,18),
    "verifiedAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CryptoPayoutDestination_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CryptoPayoutDestination_asset_network_address_key" ON "CryptoPayoutDestination"("asset", "network", "address");

-- CreateIndex
CREATE INDEX "CryptoPayoutDestination_asset_active_idx" ON "CryptoPayoutDestination"("asset", "active");