-- CreateTable
CREATE TABLE "MigrationQuarantine" (
    "id" TEXT NOT NULL,
    "sourceTable" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationQuarantine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "migration_state" (
    "source_table" TEXT NOT NULL,
    "last_successful_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "migration_state_pkey" PRIMARY KEY ("source_table")
);

-- CreateIndex
CREATE INDEX "MigrationQuarantine_sourceTable_sourceId_idx" ON "MigrationQuarantine"("sourceTable", "sourceId");

-- CreateIndex
CREATE INDEX "MigrationQuarantine_createdAt_idx" ON "MigrationQuarantine"("createdAt");
