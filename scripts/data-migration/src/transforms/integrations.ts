import { encryptTokens } from "../../../../backend/src/prisma/encryption.js";
import type { LegacyRow, MigrationTask, TargetWrite } from "../types.js";
import {
  createdAt,
  object,
  optionalString,
  requiredString,
  updatedAt,
} from "./helpers.js";

export const integrationsTask: MigrationTask = {
  key: "integrations",
  sourceTable: "user_profiles",
  targetTables: ["UserIntegration"],
  dependsOn: ["users"],
  groups: ["users", "all"],
  orderColumn: "user_id",
  sourceId: (row) => requiredString(row, "user_id"),
  transform: transformIntegrations,
};

export function transformIntegrations(row: LegacyRow) {
  const writes: TargetWrite[] = [];
  const warnings: string[] = [];
  addIntegration(
    writes,
    warnings,
    row,
    "google_calendar_config",
    "GOOGLE_CALENDAR",
  );
  addIntegration(writes, warnings, row, "emaktab_config", "EMAKTAB");
  return { writes, warnings };
}

function addIntegration(
  writes: TargetWrite[],
  warnings: string[],
  row: LegacyRow,
  configField: string,
  provider: string,
): void {
  const config = object(row[configField]);
  if (Object.keys(config).length === 0) return;
  const accessToken = optionalString(config, "accessToken", "access_token");
  const refreshToken = optionalString(config, "refreshToken", "refresh_token");
  if (!accessToken || !refreshToken) {
    warnings.push(
      `${configField} skipped: accessToken and refreshToken are both required`,
    );
    return;
  }
  writes.push({
    table: "UserIntegration",
    data: {
      id: `${requiredString(row, "user_id")}:${provider.toLowerCase()}`,
      userId: requiredString(row, "user_id"),
      provider,
      externalId: optionalString(config, "externalId", "external_id", "email"),
      encryptedTokens: encryptTokens({
        accessToken,
        refreshToken,
        expiresAt: optionalString(config, "expiresAt", "expires_at"),
      }),
      metadata: {
        kind: "json",
        value: withoutSecrets(config),
      },
      isConnected: true,
      lastSyncAt: config.last_sync_at
        ? new Date(String(config.last_sync_at))
        : null,
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    },
  });
}

function withoutSecrets(config: LegacyRow): LegacyRow {
  const sanitized = { ...config };
  for (const key of [
    "accessToken",
    "access_token",
    "refreshToken",
    "refresh_token",
  ]) {
    delete sanitized[key];
  }
  return sanitized;
}
