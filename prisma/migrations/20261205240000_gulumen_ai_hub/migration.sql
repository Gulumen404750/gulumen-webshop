CREATE TABLE IF NOT EXISTS "GulumenAiRequestLog" (
    "id" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "userId" TEXT,
    "success" BOOLEAN NOT NULL,
    "model" TEXT,
    "provider" TEXT NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "latencyMs" INTEGER,
    "estimatedCostUsd" DOUBLE PRECISION,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiRequestLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiRequestLog_createdAt_idx" ON "GulumenAiRequestLog"("createdAt");
CREATE INDEX IF NOT EXISTS "GulumenAiRequestLog_feature_createdAt_idx" ON "GulumenAiRequestLog"("feature", "createdAt");
CREATE INDEX IF NOT EXISTS "GulumenAiRequestLog_userId_feature_createdAt_idx" ON "GulumenAiRequestLog"("userId", "feature", "createdAt");

CREATE TABLE IF NOT EXISTS "AuctionListingVisionCache" (
    "id" TEXT NOT NULL,
    "imageFingerprint" TEXT NOT NULL,
    "suggestion" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuctionListingVisionCache_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuctionListingVisionCache_imageFingerprint_key" ON "AuctionListingVisionCache"("imageFingerprint");