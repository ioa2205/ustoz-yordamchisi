-- Phase 11b — admin backend.
--
-- AiUsageDaily: pre-computed daily roll-up of AiUsageEvent powering the admin
-- AI cost dashboards (/admin/ai/costs, /admin/ai/usage/users/top). Phase 1's
-- init migration is frozen, so this table ships as a follow-up migration.
--
-- The `compute-ai-usage-daily` BullMQ job repopulates it nightly via
-- delete-then-insert per day. That keeps the job idempotent without a unique
-- constraint over the nullable userId (Postgres treats NULLs as distinct, so a
-- unique index would not collapse anonymous-usage rows on re-run).

CREATE TABLE "AiUsageDaily" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "feature" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "userId" TEXT,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "callCount" INTEGER NOT NULL DEFAULT 0,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageDaily_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageDaily_day_idx" ON "AiUsageDaily"("day");
CREATE INDEX "AiUsageDaily_userId_day_idx" ON "AiUsageDaily"("userId", "day");
CREATE INDEX "AiUsageDaily_feature_day_idx" ON "AiUsageDaily"("feature", "day");

-- Trigram search for the admin user directory (/admin/users?q=...). The `q`
-- filter does fuzzy matching on User.email and Profile.fullName.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "User_email_trgm_idx" ON "User" USING gin ("email" gin_trgm_ops);
CREATE INDEX "Profile_fullName_trgm_idx" ON "Profile" USING gin ("fullName" gin_trgm_ops);
