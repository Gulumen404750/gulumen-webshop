-- AI tanítási hozzájárulás (egy felhasználó – egy aktuális állapot + audit napló)

CREATE TABLE IF NOT EXISTS "GulumenAiTrainingConsent" (
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "permittedPurposes" JSONB NOT NULL,
    "grantedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GulumenAiTrainingConsent_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE IF NOT EXISTS "GulumenAiTrainingConsentLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "statusAfter" TEXT NOT NULL,
    "permittedPurposes" JSONB,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GulumenAiTrainingConsentLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GulumenAiTrainingConsentLog_userId_createdAt_idx" ON "GulumenAiTrainingConsentLog"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "GulumenAiTrainingConsentLog_policyVersion_idx" ON "GulumenAiTrainingConsentLog"("policyVersion");

ALTER TABLE "GulumenAiTrainingConsent" ADD CONSTRAINT "GulumenAiTrainingConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;