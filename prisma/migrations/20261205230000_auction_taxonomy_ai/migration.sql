ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "categoryNodeId" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "colors" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "materials" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "gender" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "productModel" TEXT;

CREATE INDEX IF NOT EXISTS "AuctionListing_brand_idx" ON "AuctionListing"("brand");
CREATE INDEX IF NOT EXISTS "AuctionListing_category_idx" ON "AuctionListing"("category");
CREATE INDEX IF NOT EXISTS "AuctionListing_categoryNodeId_idx" ON "AuctionListing"("categoryNodeId");
CREATE INDEX IF NOT EXISTS "AuctionListing_color_idx" ON "AuctionListing"("color");
CREATE INDEX IF NOT EXISTS "AuctionListing_conditionLabel_idx" ON "AuctionListing"("conditionLabel");

CREATE TABLE IF NOT EXISTS "AuctionCategoryNode" (
    "id" TEXT NOT NULL,
    "parentId" TEXT,
    "slug" TEXT NOT NULL,
    "labelHu" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "labelDe" TEXT NOT NULL DEFAULT '',
    "labelRo" TEXT NOT NULL DEFAULT '',
    "sizeProfile" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "AuctionCategoryNode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionCategoryNode_parentId_slug_key" ON "AuctionCategoryNode"("parentId", "slug");
CREATE INDEX IF NOT EXISTS "AuctionCategoryNode_parentId_idx" ON "AuctionCategoryNode"("parentId");

ALTER TABLE "AuctionCategoryNode" ADD CONSTRAINT "AuctionCategoryNode_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AuctionCategoryNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AuctionListing" ADD CONSTRAINT "AuctionListing_categoryNodeId_fkey" FOREIGN KEY ("categoryNodeId") REFERENCES "AuctionCategoryNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "AuctionBrand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "AuctionBrand_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionBrand_name_key" ON "AuctionBrand"("name");

CREATE TABLE IF NOT EXISTS "AuctionAiVisionLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "imageCount" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "estimatedCostUsd" DOUBLE PRECISION,
    "imageFingerprint" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuctionAiVisionLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AuctionAiVisionLog_createdAt_idx" ON "AuctionAiVisionLog"("createdAt");
CREATE INDEX IF NOT EXISTS "AuctionAiVisionLog_userId_idx" ON "AuctionAiVisionLog"("userId");