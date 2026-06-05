import type {
  JsonValue,
  LegacyRow,
  MigrationTask,
  TargetWrite,
  TextArrayValue,
  TransformResult,
} from "../types.js";

export class TransformError extends Error {}

export function simpleTask(input: {
  key: string;
  sourceTable: string;
  targetTable: string;
  dependsOn?: string[];
  groups?: string[];
  orderColumn?: string;
  whereSql?: string;
  conflictColumns?: string[];
  sourceId?: MigrationTask["sourceId"];
  loadBatch?: MigrationTask["loadBatch"];
  finalize?: MigrationTask["finalize"];
  map: (row: LegacyRow) => Record<string, unknown>;
}): MigrationTask {
  return {
    key: input.key,
    sourceTable: input.sourceTable,
    targetTables: [input.targetTable],
    dependsOn: input.dependsOn ?? [],
    groups: input.groups ?? ["all"],
    orderColumn: input.orderColumn,
    whereSql: input.whereSql,
    sourceId: input.sourceId,
    loadBatch: input.loadBatch,
    finalize: input.finalize,
    transform: (row) => ({
      writes: [
        {
          table: input.targetTable,
          data: input.map(row),
          conflictColumns: input.conflictColumns,
        },
      ],
    }),
  };
}

export function result(...writes: TargetWrite[]): TransformResult {
  return { writes };
}

export function json(value: unknown, fallback: unknown = {}): JsonValue {
  return { kind: "json", value: parseJson(value, fallback) };
}

export function textArray(value: unknown): TextArrayValue {
  const parsed = parseJson(value, value);
  if (!Array.isArray(parsed)) return { kind: "text-array", value: [] };
  return { kind: "text-array", value: parsed.map((item) => String(item)) };
}

export function parseJson(value: unknown, fallback: unknown = {}): unknown {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return fallback;
  }
}

export function object(value: unknown): LegacyRow {
  const parsed = parseJson(value, {});
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as LegacyRow)
    : {};
}

export function pick<T = unknown>(
  row: LegacyRow,
  ...keys: string[]
): T | undefined {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) return row[key] as T;
  }
  return undefined;
}

export function requiredString(row: LegacyRow, ...keys: string[]): string {
  const value = optionalString(row, ...keys);
  if (!value)
    throw new TransformError(`Missing required field: ${keys.join(" / ")}`);
  return value;
}

export function optionalString(
  row: LegacyRow,
  ...keys: string[]
): string | null {
  const value = pick(row, ...keys);
  if (value === undefined || value === null || value === "") return null;
  return String(value);
}

export function integer(
  row: LegacyRow,
  fallback: number,
  ...keys: string[]
): number {
  const value = pick(row, ...keys);
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed))
    throw new TransformError(`Invalid integer for ${keys.join(" / ")}`);
  return Math.trunc(parsed);
}

export function optionalInteger(
  row: LegacyRow,
  ...keys: string[]
): number | null {
  const value = pick(row, ...keys);
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed))
    throw new TransformError(`Invalid integer for ${keys.join(" / ")}`);
  return Math.trunc(parsed);
}

export function bool(
  row: LegacyRow,
  fallback: boolean,
  ...keys: string[]
): boolean {
  const value = pick(row, ...keys);
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return !["false", "f", "0", "no", "off"].includes(
    String(value).toLowerCase(),
  );
}

export function date(row: LegacyRow, ...keys: string[]): Date | null {
  const value = pick(row, ...keys);
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) return value;
  const input = String(value);
  const parsed = new Date(
    /[zZ]|[+-]\d\d:?\d\d$/.test(input) ? input : `${input}Z`,
  );
  if (Number.isNaN(parsed.valueOf()))
    throw new TransformError(`Invalid date for ${keys.join(" / ")}`);
  return parsed;
}

export function requiredDate(row: LegacyRow, ...keys: string[]): Date {
  const value = date(row, ...keys);
  if (!value)
    throw new TransformError(`Missing required date: ${keys.join(" / ")}`);
  return value;
}

export function enumValue(
  row: LegacyRow,
  fallback: string,
  keys: string[],
  aliases: Record<string, string> = {},
): string {
  const raw = optionalString(row, ...keys);
  if (!raw) return fallback;
  const normalized = raw
    .trim()
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
  return aliases[normalized] ?? normalized;
}

export function phoneE164(row: LegacyRow, ...keys: string[]): string | null {
  const phone = optionalString(row, ...keys);
  if (!phone) return null;
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new TransformError(`Invalid E.164 phone number: ${phone}`);
  }
  return phone;
}

export function createdAt(row: LegacyRow): Date {
  return date(row, "created_at", "createdAt") ?? new Date(0);
}

export function updatedAt(row: LegacyRow): Date {
  return date(row, "updated_at", "updatedAt") ?? createdAt(row);
}

export function id(row: LegacyRow): string {
  return requiredString(row, "id");
}

export function compact<T extends Record<string, unknown>>(input: T): T {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as T;
}

export function profileFromJoinedUser(row: LegacyRow): LegacyRow {
  return object(row.__profile);
}

export function locale(row: LegacyRow, ...keys: string[]): string {
  return enumValue(row, "EN", keys, {
    ENGLISH: "EN",
    RUSSIAN: "RU",
    UZBEK: "UZ",
    UZBEK_LATIN: "UZ",
    UZ_LATIN: "UZ",
  });
}
