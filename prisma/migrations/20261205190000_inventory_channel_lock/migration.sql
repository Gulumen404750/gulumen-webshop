CREATE TABLE "InventoryChannelLock" (
    "lockKey" TEXT NOT NULL,
    "sku" TEXT,
    "productId" TEXT,
    "channel" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryChannelLock_pkey" PRIMARY KEY ("lockKey")
);

CREATE INDEX "InventoryChannelLock_sku_idx" ON "InventoryChannelLock"("sku");
CREATE INDEX "InventoryChannelLock_productId_idx" ON "InventoryChannelLock"("productId");