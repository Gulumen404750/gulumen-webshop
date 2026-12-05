CREATE TABLE IF NOT EXISTS "GulumenAiStorageSnapshot" (
    "id" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "databaseBytes" BIGINT NOT NULL,
    "aiTablesBytes" BIGINT NOT NULL,
    "textKnowledgeBytes" BIGINT NOT NULL,
    "vectorBytes" BIGINT NOT NULL,
    "cacheBytes" BIGINT NOT NULL,
    "learnedExampleCount" INTEGER NOT NULL,
    "imageRefCount" INTEGER NOT NULL,
    "hostTotalBytes" BIGINT,
    "hostFreeBytes" BIGINT,
    CONSTRAINT "GulumenAiStorageSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiStorageSnapshot_recordedAt_idx" ON "GulumenAiStorageSnapshot"("recordedAt");

CREATE TABLE IF NOT EXISTS "GulumenAiKnowledgeBackup" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "byteSize" BIGINT NOT NULL,
    "storageKind" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiKnowledgeBackup_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiKnowledgeBackup_version_key" ON "GulumenAiKnowledgeBackup"("version");
CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeBackup_createdAt_idx" ON "GulumenAiKnowledgeBackup"("createdAt");