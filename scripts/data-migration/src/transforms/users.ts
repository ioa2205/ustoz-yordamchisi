import type { LegacyRow, MigrationTask } from "../types.js";
import {
  bool,
  compact,
  createdAt,
  date,
  enumValue,
  id,
  json,
  locale,
  object,
  optionalString,
  phoneE164,
  profileFromJoinedUser,
  requiredString,
  updatedAt,
} from "./helpers.js";

export const usersTask: MigrationTask = {
  key: "users",
  sourceTable: "users",
  targetTables: ["User", "Profile", "UserPreferences"],
  dependsOn: [],
  groups: ["users", "all"],
  loadBatch: async (legacy, afterId, limit) => {
    const values = afterId === undefined ? [limit] : [afterId, limit];
    const cursor = afterId === undefined ? "" : "WHERE u.id::text > $1";
    const limitParam = afterId === undefined ? "$1" : "$2";
    return legacy.query(
      `SELECT u.*, to_jsonb(p) AS __profile
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${cursor}
       ORDER BY u.id::text
       LIMIT ${limitParam}`,
      values,
    );
  },
  transform: transformUser,
};

export function transformUser(row: LegacyRow) {
  const profile = profileFromJoinedUser(row);
  const userId = id(row);
  const email = requiredString(row, "email").toLowerCase();
  const isActive = bool(row, true, "is_active", "isActive");
  const isVerified = bool(row, false, "email_verified", "is_verified");
  const phoneVerified = bool(row, false, "phone_verified");
  const phone = phoneE164(row, "phone_number", "phone_e164", "phoneE164");
  const created = createdAt(row);

  return {
    writes: [
      {
        table: "User",
        data: compact({
          id: userId,
          email,
          emailVerifiedAt: isVerified ? created : null,
          passwordHash: optionalString(row, "hashed_password", "password_hash"),
          googleId: optionalString(row, "google_id"),
          phoneE164: phone,
          phoneVerifiedAt: phoneVerified ? created : null,
          role: enumValue(row, "TEACHER", ["role"], {
            USER: "TEACHER",
            OWNER: "TEACHER",
          }),
          status: isActive ? "ACTIVE" : "DEACTIVATED",
          authProvider: enumValue(row, "EMAIL", ["auth_provider"]),
          createdAt: created,
          updatedAt: updatedAt(row),
          lastLoginAt: date(row, "last_login_at"),
        }),
      },
      {
        table: "Profile",
        data: compact({
          userId,
          fullName:
            optionalString(profile, "full_name", "name") ??
            optionalString(row, "full_name", "name") ??
            email.split("@")[0]!,
          avatarUrl: optionalString(profile, "avatar_url"),
          bio: optionalString(profile, "bio"),
          subject: optionalString(profile, "subject"),
          schoolName: optionalString(profile, "school_name", "institution"),
          experienceYears: profile.experience_years ?? null,
          uiLocale: locale(profile, "ui_language", "ui_locale"),
          theme: enumValue(profile, "LIGHT", ["theme"]),
          accentColor: optionalString(profile, "accent_color"),
          onboardingCompletedAt: date(profile, "onboarding_completed_at"),
          updatedAt: updatedAt(profile),
        }),
        conflictColumns: ["userId"],
      },
      {
        table: "UserPreferences",
        data: {
          userId,
          emailNotifications: json(profile.email_notifications, {}),
          pushNotifications: json(profile.push_notifications, {}),
          classScribeConsent: bool(profile, false, "class_scribe_consent"),
          classScribeConsentAt: date(profile, "class_scribe_consent_at"),
          updatedAt: updatedAt(profile),
        },
        conflictColumns: ["userId"],
      },
    ],
  };
}

export function profileConfig(row: LegacyRow, key: string): LegacyRow {
  return object(row[key]);
}
