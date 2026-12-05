CREATE TABLE IF NOT EXISTS "GulumenAiKnowledgeEntry" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "locale" TEXT,
    "metadata" JSONB,
    "source" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parentId" TEXT,
    "createdByUserId" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GulumenAiKnowledgeEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeEntry_status_kind_idx" ON "GulumenAiKnowledgeEntry"("status", "kind");
CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeEntry_createdAt_idx" ON "GulumenAiKnowledgeEntry"("createdAt");
CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeEntry_parentId_idx" ON "GulumenAiKnowledgeEntry"("parentId");

CREATE TABLE IF NOT EXISTS "GulumenAiLearningLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entryId" TEXT,
    "actorUserId" TEXT,
    "snapshot" JSONB,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiLearningLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiLearningLog_createdAt_idx" ON "GulumenAiLearningLog"("createdAt");
CREATE INDEX IF NOT EXISTS "GulumenAiLearningLog_entryId_idx" ON "GulumenAiLearningLog"("entryId");