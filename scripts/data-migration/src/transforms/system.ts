import { createHash } from "node:crypto";
import type { LegacyRow } from "../types.js";
import {
  bool,
  createdAt,
  date,
  id,
  integer,
  json,
  optionalString,
  phoneE164,
  requiredDate,
  requiredString,
  simpleTask,
  updatedAt,
} from "./helpers.js";

const FEATURE_CODES: Record<string, string> = {
  LESSON_PLAN: "lesson-plan",
  REFINE_LESSON: "refine-lesson",
  VISUAL_BOARD: "visual-board",
  RESOURCE: "resource",
  PRESENTATION: "presentation",
  ASSESS_WORK: "assess-work",
  SCAN_QUIZ: "scan-quiz",
  ANALYZE_CLASS: "analyze-class",
  ANALYZE_STUDENT: "analyze-student",
  PARENT_MESSAGE: "parent-message",
  MORNING_BRIEFING: "morning-briefing",
  TEACHER_SUMMARY: "teacher-summary",
  STUDENT_SUMMARY: "student-summary",
  TRANSCRIBE: "transcribe",
};

export const systemTasks = [
  simpleTask({
    key: "ai-usage-events",
    sourceTable: "feature_usage_logs",
    targetTable: "AiUsageEvent",
    dependsOn: ["users"],
    whereSql: "is_ai_call = TRUE",
    map: (row) => ({
      id: id(row),
      userId: optionalString(row, "user_id"),
      feature: mapFeature(requiredString(row, "feature")),
      model: optionalString(row, "ai_model", "model") ?? "legacy",
      promptVersion: optionalString(row, "prompt_version"),
      inputTokens: integer(row, 0, "input_tokens"),
      outputTokens: integer(row, 0, "output_tokens"),
      estimatedCostUsd: optionalString(row, "estimated_cost_usd") ?? "0",
      durationMs: integer(row, 0, "duration_ms"),
      success: bool(row, true, "success"),
      errorCode: optionalString(row, "error_code"),
      requestId: optionalString(row, "request_id") ?? `legacy:${id(row)}`,
      createdAt: createdAt(row),
    }),
  }),
  simpleTask({
    key: "activity-logs",
    sourceTable: "activity_logs",
    targetTable: "ActivityLog",
    dependsOn: ["users"],
    whereSql: "created_at >= NOW() - INTERVAL '1 year'",
    map: (row) => ({
      id: id(row),
      actorId: optionalString(row, "actor_id", "user_id"),
      action: requiredString(row, "action"),
      targetType: optionalString(row, "target_type"),
      targetId: optionalString(row, "target_id"),
      details: json(row.details, {}),
      ipAddress: optionalString(row, "ip_address"),
      createdAt: createdAt(row),
    }),
  }),
  simpleTask({
    key: "system-settings",
    sourceTable: "system_settings",
    targetTable: "SystemSetting",
    orderColumn: "key",
    sourceId: (row) => requiredString(row, "key"),
    conflictColumns: ["key"],
    map: (row) => ({
      key: requiredString(row, "key"),
      value: json(row.value, {}),
      updatedBy: optionalString(row, "updated_by"),
      updatedAt: updatedAt(row),
    }),
  }),
  simpleTask({
    key: "contact-messages",
    sourceTable: "contact_messages",
    targetTable: "ContactMessage",
    finalize: async (tx) => {
      await tx.$queryRawUnsafe(
        `SELECT setval(
          pg_get_serial_sequence('"ContactMessage"', 'id'),
          COALESCE((SELECT MAX("id") FROM "ContactMessage"), 1),
          EXISTS (SELECT 1 FROM "ContactMessage")
        )`,
      );
    },
    map: (row) => ({
      id: integer(row, 0, "id"),
      name: requiredString(row, "name"),
      email: requiredString(row, "email"),
      subject: optionalString(row, "subject"),
      body: requiredString(row, "body", "message"),
      isRead: bool(row, false, "is_read"),
      createdAt: createdAt(row),
    }),
  }),
  simpleTask({
    key: "phone-verifications",
    sourceTable: "phone_verifications",
    targetTable: "PhoneVerification",
    whereSql: "expires_at > NOW() AND created_at >= NOW() - INTERVAL '1 hour'",
    map: transformPhoneVerification,
  }),
];

export function transformPhoneVerification(row: LegacyRow) {
  const legacyCode = optionalString(row, "code");
  const phone = phoneE164(row, "phone_number", "phone_e164", "phone");
  if (!phone) throw new Error("PhoneVerification phone number is required");
  return {
    id: id(row),
    phoneE164: phone,
    codeHash:
      optionalString(row, "code_hash") ??
      createHash("sha256")
        .update(requiredString({ code: legacyCode }, "code"))
        .digest("hex"),
    expiresAt: requiredDate(row, "expires_at"),
    attempts: integer(row, 0, "attempts"),
    verifiedAt: bool(row, false, "verified")
      ? (date(row, "updated_at") ?? createdAt(row))
      : null,
    usedAt: bool(row, false, "used")
      ? (date(row, "updated_at") ?? createdAt(row))
      : null,
    createdAt: createdAt(row),
  };
}

function mapFeature(feature: string): string {
  const normalized = feature
    .trim()
    .replace(/[\s/-]+/g, "_")
    .toUpperCase();
  return (
    FEATURE_CODES[normalized] ??
    `legacy-${normalized.toLowerCase().replace(/_/g, "-")}`
  );
}
