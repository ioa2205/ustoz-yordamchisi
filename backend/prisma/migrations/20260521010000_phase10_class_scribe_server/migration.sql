ALTER TABLE "ClassSession"
ADD COLUMN "title" TEXT,
ADD COLUMN "consentVersion" TEXT NOT NULL DEFAULT '2026-01-15',
ADD COLUMN "uploadAudioR2Prefix" TEXT NOT NULL DEFAULT '',
ADD COLUMN "transcriptionSessionToken" TEXT;

ALTER TABLE "TranscriptChunk"
ADD COLUMN "isFinal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "audioFileKey" TEXT,
ADD COLUMN "needsRedaction" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "excludedFromSummary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "ClassSession"
SET "uploadAudioR2Prefix" = CONCAT('private/scribe/', "id", '/')
WHERE "uploadAudioR2Prefix" = '';

DROP INDEX IF EXISTS "TranscriptChunk_sessionId_sequence_idx";
CREATE UNIQUE INDEX "TranscriptChunk_sessionId_sequence_key" ON "TranscriptChunk"("sessionId", "sequence");
CREATE INDEX "TranscriptChunk_sessionId_sequence_idx" ON "TranscriptChunk"("sessionId", "sequence");
