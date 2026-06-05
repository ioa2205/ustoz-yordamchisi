import type { TargetTransaction, TargetWrite, WriteValue } from "./types.js";

export function quoteIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new Error(`Unsafe SQL identifier: ${value}`);
  }
  return `"${value}"`;
}

export async function upsertWrite(
  tx: TargetTransaction,
  write: TargetWrite,
): Promise<void> {
  const entries = Object.entries(write.data).filter(
    ([, value]) => value !== undefined,
  );
  if (entries.length === 0)
    throw new Error(`No values supplied for ${write.table}`);
  const conflictColumns = write.conflictColumns ?? ["id"];
  const updateColumns =
    write.updateColumns ??
    entries
      .map(([column]) => column)
      .filter((column) => !conflictColumns.includes(column));
  const values: unknown[] = [];
  const placeholders = entries.map(([, value], index) => {
    const encoded = encodeValue(value);
    values.push(encoded.value);
    return `$${index + 1}${encoded.cast}`;
  });
  const assignments = updateColumns
    .map(
      (column) =>
        `${quoteIdentifier(column)} = EXCLUDED.${quoteIdentifier(column)}`,
    )
    .join(", ");
  const onConflict = assignments
    ? `DO UPDATE SET ${assignments}`
    : "DO NOTHING";
  const sql = [
    `INSERT INTO ${quoteIdentifier(write.table)}`,
    `(${entries.map(([column]) => quoteIdentifier(column)).join(", ")})`,
    `VALUES (${placeholders.join(", ")})`,
    `ON CONFLICT (${conflictColumns.map(quoteIdentifier).join(", ")}) ${onConflict}`,
  ].join(" ");
  await tx.$executeRawUnsafe(sql, ...values);
}

function encodeValue(value: WriteValue): { value: unknown; cast: string } {
  if (isTaggedValue(value)) {
    if (value.kind === "json") {
      return { value: JSON.stringify(value.value), cast: "::jsonb" };
    }
    return { value: encodePgTextArray(value.value), cast: "::text[]" };
  }
  return { value, cast: "" };
}

function isTaggedValue(
  value: WriteValue,
): value is
  | { kind: "json"; value: unknown }
  | { kind: "text-array"; value: string[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "json" || value.kind === "text-array")
  );
}

function encodePgTextArray(values: string[]): string {
  return `{${values.map((value) => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}`;
}
