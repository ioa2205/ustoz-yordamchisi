-- DropIndex
DROP INDEX "Profile_fullName_trgm_idx";

-- DropIndex
DROP INDEX "User_email_trgm_idx";

-- AlterTable
ALTER TABLE "TranscriptChunk" ALTER COLUMN "updatedAt" DROP DEFAULT;
