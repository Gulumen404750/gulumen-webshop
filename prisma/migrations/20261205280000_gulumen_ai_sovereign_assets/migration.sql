CREATE TABLE IF NOT EXISTS "GulumenAiLearningImage" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "contentSha256" TEXT NOT NULL,
    "byteSize" BIGINT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "storageKind" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "consentBasis" TEXT NOT NULL,
    "uploaderUserId" TEXT,
    "referenceCount" INTEGER NOT NULL DEFAULT 1,
    "gdprErasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GulumenAiLearningImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiLearningImage_fingerprint_key" ON "GulumenAiLearningImage"("fingerprint");
CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiLearningImage_contentSha256_key" ON "GulumenAiLearningImage"("contentSha256");
CREATE INDEX IF NOT EXISTS "GulumenAiLearningImage_uploaderUserId_idx" ON "GulumenAiLearningImage"("uploaderUserId");

CREATE TABLE IF NOT EXISTS "GulumenAiExportJob" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "totalParts" INTEGER NOT NULL,
    "completedParts" INTEGER NOT NULL DEFAULT 0,
    "manifest" JSONB,
    "storageDir" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GulumenAiExportJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "GulumenAiBackupRun" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sha256" TEXT,
    "byteSize" BIGINT,
    "storageKind" TEXT,
    "storagePath" TEXT,
    "verifiedOk" BOOLEAN,
    "restoreTestOk" BOOLEAN,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiBackupRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiBackupRun_createdAt_idx" ON "GulumenAiBackupRun"("createdAt");

ALTER TABLE "GulumenAiKnowledgeBackup" ADD COLUMN IF NOT EXISTS "backupKind" TEXT NOT NULL DEFAULT 'weekly_full';