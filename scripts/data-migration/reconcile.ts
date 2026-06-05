import { writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { LegacyClient } from "./src/legacy-client.js";
import { quoteIdentifier } from "./src/sql.js";

interface ReconciliationEntry {
  name: string;
  sourceTable: string;
  targetTable: string;
  sourceWhere?: string;
  targetWhere?: string;
  sourceKeys?: string[];
  targetKeys?: string[];
  spotCheck?: boolean;
}

interface ReconciliationResult extends ReconciliationEntry {
  sourceCount: number;
  targetCount: number;
  countMatches: boolean;
  spotChecked: number;
  missingTargetKeys: string[][];
}

const ENTRIES: ReconciliationEntry[] = [
  entry("users", "users", "User"),
  entry(
    "profiles",
    "users",
    "Profile",
    undefined,
    undefined,
    ["id"],
    ["userId"],
  ),
  entry(
    "preferences",
    "users",
    "UserPreferences",
    undefined,
    undefined,
    ["id"],
    ["userId"],
  ),
  integration(
    "google-calendar-integrations",
    "google_calendar_config",
    "GOOGLE_CALENDAR",
  ),
  integration("emaktab-integrations", "emaktab_config", "EMAKTAB"),
  entry("communities", "communities", "Community"),
  entry(
    "community-memberships",
    "community_memberships",
    "CommunityMembership",
  ),
  entry("community-posts", "community_posts", "CommunityPost"),
  composite(
    "post-votes",
    "post_votes",
    "PostVote",
    ["post_id", "user_id"],
    ["postId", "userId"],
  ),
  entry("community-comments", "community_comments", "CommunityComment"),
  composite(
    "saved-posts",
    "saved_posts",
    "SavedPost",
    ["post_id", "user_id"],
    ["postId", "userId"],
  ),
  entry("classrooms", "classrooms", "Classroom"),
  entry("syllabus-units", "syllabus_units", "SyllabusUnit"),
  entry("syllabus-topics", "syllabus_topics", "SyllabusTopic"),
  entry("students", "students", "Student"),
  entry("enrollments", "enrollments", "Enrollment"),
  entry("grade-categories", "grade_categories", "GradeCategory"),
  entry("assignments", "assignments", "Assignment"),
  entry("learning-standards", "learning_standards", "LearningStandard"),
  composite(
    "assignment-standards",
    "assignment_standards",
    "AssignmentStandard",
    ["assignment_id", "standard_id"],
    ["assignmentId", "standardId"],
  ),
  entry("grades", "grades", "Grade"),
  entry("grade-change-logs", "grade_change_logs", "GradeChangeLog"),
  entry("attendance-records", "attendance_records", "AttendanceRecord"),
  entry("student-notes", "student_notes", "StudentNote"),
  entry("communication-logs", "communication_logs", "CommunicationLog"),
  entry("standard-masteries", "standard_masteries", "StandardMastery"),
  entry("risk-scores", "risk_scores", "RiskScore"),
  entry("interventions", "interventions", "Intervention"),
  entry("intervention-notes", "intervention_notes", "InterventionNote"),
  entry("learning-goals", "learning_goals", "LearningGoal"),
  entry("calendar-categories", "calendar_categories", "CalendarCategory"),
  entry("calendar-events", "calendar_events", "CalendarEvent"),
  library(
    "lesson-plans",
    "LessonPlan",
    "'LESSON_PLAN', 'LESSONPLAN', 'LESSON'",
  ),
  library("resources", "Resource", "'RESOURCE'"),
  library("presentations", "Presentation", "'PRESENTATION'"),
  library("quizzes", "Quiz", "'QUIZ'"),
  entry(
    "library-favorites",
    "library_items",
    "LibraryFavorite",
    "is_favorite = TRUE",
    undefined,
    ["user_id", "id"],
    ["userId", "itemId"],
  ),
  entry(
    "ai-usage-events",
    "feature_usage_logs",
    "AiUsageEvent",
    "is_ai_call = TRUE",
  ),
  entry(
    "activity-logs",
    "activity_logs",
    "ActivityLog",
    "created_at >= NOW() - INTERVAL '1 year'",
  ),
  entry(
    "system-settings",
    "system_settings",
    "SystemSetting",
    undefined,
    undefined,
    ["key"],
    ["key"],
  ),
  entry("contact-messages", "contact_messages", "ContactMessage"),
  entry(
    "phone-verifications",
    "phone_verifications",
    "PhoneVerification",
    "expires_at > NOW() AND created_at >= NOW() - INTERVAL '1 hour'",
  ),
];

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const reportPath =
    valueAfter(args, "--report") ??
    "scripts/data-migration/reconciliation-report.json";
  const legacy = new LegacyClient();
  const prisma = new PrismaClient();
  try {
    const tables = [] as ReconciliationResult[];
    for (const item of ENTRIES)
      tables.push(await reconcileEntry(legacy, prisma, item));
    const quarantine = await targetCount(prisma, "MigrationQuarantine");
    const report = {
      dryRun,
      generatedAt: new Date().toISOString(),
      quarantine,
      matches:
        quarantine === 0 &&
        tables.every(
          (table) => table.countMatches && table.missingTargetKeys.length === 0,
        ),
      tables,
    };
    const json = `${JSON.stringify(report, null, 2)}\n`;
    await writeFile(reportPath, json, "utf8");
    process.stdout.write(json);
    if (!dryRun && !report.matches) process.exitCode = 2;
  } finally {
    await Promise.all([legacy.close(), prisma.$disconnect()]);
  }
}

async function reconcileEntry(
  legacy: LegacyClient,
  prisma: PrismaClient,
  item: ReconciliationEntry,
): Promise<ReconciliationResult> {
  const sourceCount = await legacy.count(item.sourceTable, item.sourceWhere);
  const targetRows = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT count(*) AS count FROM ${quoteIdentifier(item.targetTable)}${item.targetWhere ? ` WHERE ${item.targetWhere}` : ""}`,
  );
  const targetCount = Number(targetRows[0]?.count ?? 0);
  const keys = item.sourceKeys ?? ["id"];
  const targetKeys = item.targetKeys ?? ["id"];
  const samples =
    item.spotCheck === false
      ? []
      : await legacy.query<Record<string, unknown>>(
          `SELECT ${keys.map(quoteIdentifier).join(", ")}
           FROM ${quoteIdentifier(item.sourceTable)}
           ${item.sourceWhere ? `WHERE ${item.sourceWhere}` : ""}
           ORDER BY random()
           LIMIT 100`,
        );
  const missingTargetKeys: string[][] = [];
  for (const sample of samples) {
    const values = keys.map((key) => String(sample[key]));
    const predicates = targetKeys.map(
      (key, index) => `${quoteIdentifier(key)}::text = $${index + 1}`,
    );
    if (item.targetWhere) predicates.unshift(`(${item.targetWhere})`);
    const rows = await prisma.$queryRawUnsafe<Array<{ exists: boolean }>>(
      `SELECT EXISTS (SELECT 1 FROM ${quoteIdentifier(item.targetTable)} WHERE ${predicates.join(" AND ")}) AS exists`,
      ...values,
    );
    if (!rows[0]?.exists) missingTargetKeys.push(values);
  }
  return {
    ...item,
    sourceCount,
    targetCount,
    countMatches: sourceCount === targetCount,
    spotChecked: samples.length,
    missingTargetKeys,
  };
}

async function targetCount(
  prisma: PrismaClient,
  table: string,
): Promise<number> {
  const rows = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT count(*) AS count FROM ${quoteIdentifier(table)}`,
  );
  return Number(rows[0]?.count ?? 0);
}

function entry(
  name: string,
  sourceTable: string,
  targetTable: string,
  sourceWhere?: string,
  targetWhere?: string,
  sourceKeys?: string[],
  targetKeys?: string[],
): ReconciliationEntry {
  return {
    name,
    sourceTable,
    targetTable,
    sourceWhere,
    targetWhere,
    sourceKeys,
    targetKeys,
  };
}

function composite(
  name: string,
  sourceTable: string,
  targetTable: string,
  sourceKeys: string[],
  targetKeys: string[],
): ReconciliationEntry {
  return entry(
    name,
    sourceTable,
    targetTable,
    undefined,
    undefined,
    sourceKeys,
    targetKeys,
  );
}

function integration(
  name: string,
  field: string,
  provider: string,
): ReconciliationEntry {
  const where = `${field} IS NOT NULL
    AND COALESCE(${field}->>'accessToken', ${field}->>'access_token') IS NOT NULL
    AND COALESCE(${field}->>'refreshToken', ${field}->>'refresh_token') IS NOT NULL`;
  return entry(
    name,
    "user_profiles",
    "UserIntegration",
    where,
    `"provider" = '${provider}'`,
    ["user_id"],
    ["userId"],
  );
}

function library(
  name: string,
  targetTable: string,
  types: string,
): ReconciliationEntry {
  return entry(name, "library_items", targetTable, `upper(type) IN (${types})`);
}

function valueAfter(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index < 0 ? undefined : args[index + 1];
}

await main();
