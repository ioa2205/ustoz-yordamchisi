-- AlterTable
ALTER TABLE "CalendarEvent" ADD COLUMN     "classroomId" TEXT,
ADD COLUMN     "lessonPlanId" TEXT,
ADD COLUMN     "seriesId" TEXT;

-- AlterTable
ALTER TABLE "LessonPlan" ADD COLUMN     "classroomId" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "CalendarEvent_classroomId_startsAt_idx" ON "CalendarEvent"("classroomId", "startsAt");

-- CreateIndex
CREATE INDEX "CalendarEvent_lessonPlanId_idx" ON "CalendarEvent"("lessonPlanId");

-- CreateIndex
CREATE INDEX "CalendarEvent_ownerId_seriesId_idx" ON "CalendarEvent"("ownerId", "seriesId");

-- CreateIndex
CREATE INDEX "LessonPlan_classroomId_idx" ON "LessonPlan"("classroomId");

-- AddForeignKey
ALTER TABLE "LessonPlan" ADD CONSTRAINT "LessonPlan_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_lessonPlanId_fkey" FOREIGN KEY ("lessonPlanId") REFERENCES "LessonPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;


UPDATE "LessonPlan" SET "reviewedAt" = "updatedAt" WHERE "reviewedAt" IS NULL;
