import { createHash } from "node:crypto";
import type { LegacyRow, TargetTransaction } from "./types.js";

export async function quarantineRow(
  tx: TargetTransaction,
  sourceTable: string,
  sourceId: string,
  reason: string,
  payload: LegacyRow,
): Promise<void> {
  await tx.$executeRawUnsafe(
    `INSERT INTO "MigrationQuarantine" ("id", "sourceTable", "sourceId", "reason", "payload")
     VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT ("id") DO UPDATE SET
       "reason" = EXCLUDED."reason",
       "payload" = EXCLUDED."payload",
       "createdAt" = NOW()`,
    createHash("sha256").update(`${sourceTable}:${sourceId}`).digest("hex"),
    sourceTable,
    sourceId,
    reason,
    JSON.stringify(payload, jsonReplacer),
  );
}

function jsonReplacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}
