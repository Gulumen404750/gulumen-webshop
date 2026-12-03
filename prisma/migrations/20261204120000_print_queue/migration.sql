-- AlterTable
ALTER TABLE "Product" ADD COLUMN "estimatedPrintMinutes" INTEGER;

-- CreateTable
CREATE TABLE "PrintQueueItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "orderItemId" TEXT,
    "productName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "material" TEXT NOT NULL DEFAULT 'PETG',
    "color" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "assignedPrinter" TEXT,
    "assignedBot" TEXT,
    "estimatedPrintMinutes" INTEGER NOT NULL DEFAULT 120,
    "orderedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "priority" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrintQueueItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrintQueueItem_orderItemId_key" ON "PrintQueueItem"("orderItemId");

-- CreateIndex
CREATE INDEX "PrintQueueItem_orderId_idx" ON "PrintQueueItem"("orderId");

-- CreateIndex
CREATE INDEX "PrintQueueItem_status_category_material_orderedAt_idx" ON "PrintQueueItem"("status", "category", "material", "orderedAt");

-- AddForeignKey
ALTER TABLE "PrintQueueItem" ADD CONSTRAINT "PrintQueueItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintQueueItem" ADD CONSTRAINT "PrintQueueItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintQueueItem" ADD CONSTRAINT "PrintQueueItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;