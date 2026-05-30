ALTER TABLE "GradeCategory"
  ALTER COLUMN "weight" SET DEFAULT 1,
  ADD COLUMN "color" TEXT;

ALTER TABLE "CommunicationLog"
  ADD COLUMN "actionItems" JSONB NOT NULL DEFAULT '[]';
