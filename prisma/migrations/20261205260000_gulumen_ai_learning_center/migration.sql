CREATE TABLE IF NOT EXISTS "GulumenAiKnowledgeChunk" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" JSONB,
    "contentHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GulumenAiKnowledgeChunk_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiKnowledgeChunk_entryId_chunkIndex_key" ON "GulumenAiKnowledgeChunk"("entryId", "chunkIndex");
CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeChunk_entryId_idx" ON "GulumenAiKnowledgeChunk"("entryId");

CREATE TABLE IF NOT EXISTS "GulumenAiKnowledgeDocument" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "entryId" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiKnowledgeDocument_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiKnowledgeDocument_sha256_key" ON "GulumenAiKnowledgeDocument"("sha256");

CREATE TABLE IF NOT EXISTS "GulumenAiCatalogSyncState" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "catalogFingerprint" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
  "productCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "GulumenAiCatalogSyncState_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "GulumenAiBenchmarkCase" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiBenchmarkCase_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GulumenAiBenchmarkCase_slug_key" ON "GulumenAiBenchmarkCase"("slug");

CREATE TABLE IF NOT EXISTS "GulumenAiBenchmarkResult" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "details" JSONB NOT NULL,
    "ranAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GulumenAiBenchmarkResult_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiBenchmarkResult_ranAt_idx" ON "GulumenAiBenchmarkResult"("ranAt");
CREATE INDEX IF NOT EXISTS "GulumenAiBenchmarkResult_caseId_idx" ON "GulumenAiBenchmarkResult"("caseId");

INSERT INTO "GulumenAiCatalogSyncState" ("id", "productCount") VALUES ('default', 0) ON CONFLICT DO NOTHING;

INSERT INTO "GulumenAiBenchmarkCase" ("id", "slug", "title", "kind", "payload", "active", "createdAt")
VALUES (
  'bench_higgins_bomber',
  'higgins-black-bomber-m',
  'Higgins női fekete bomber M – nem bútor',
  'vision_diff',
  '{"description":"Regresszió: kabát, nem kanapé/bútor.","ai":{"title":"Fekete bőr kanapé","brand":"Ismeretlen","colorIds":["brown"],"categoryPathSlugs":["home","furniture"]},"final":{"title":"Higgins női fekete bomber dzseki M","brand":"Higgins","size":"M","colorIds":["black"],"materials":["PU műbőr"]},"requiredFields":["brand","colors","title"]}'::jsonb,
  true,
  CURRENT_TIMESTAMP
) ON CONFLICT ("slug") DO NOTHING;

ALTER TABLE "GulumenAiKnowledgeEntry" ADD COLUMN IF NOT EXISTS "contentHash" TEXT;
CREATE INDEX IF NOT EXISTS "GulumenAiKnowledgeEntry_contentHash_idx" ON "GulumenAiKnowledgeEntry"("contentHash");