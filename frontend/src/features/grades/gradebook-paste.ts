/**
 * Parse a spreadsheet paste (tab-separated cells, newline-separated rows) into
 * a 2-D string matrix. Trailing blank line (common when copying) is dropped.
 */
export function parsePasteGrid(text: string): string[][] {
  const normalized = text.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
  return lines.map((line) => line.split('\t'))
}

/** Coerce a pasted/typed cell into a score number, or `null` when blank/invalid. */
export function parseScore(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return null
  return Math.round(n)
}

/**
 * Decide how a single pasted spreadsheet cell maps to a grade write.
 *
 * Critical: a *blank* cell and a *non-numeric* cell are BOTH "skip" — paste must
 * never write a score. Previously the grid wrote `score: null` for any cell that
 * failed to parse but wasn't blank, which silently destroyed an existing grade
 * whenever a pasted region included a header row, free text like "absent"/"N/A",
 * or a mis-aligned text column. We only ever write a real, finite number.
 */
export function parsePastedCell(
  raw: string,
): { write: false } | { write: true; score: number } {
  const score = parseScore(raw)
  if (score === null) return { write: false }
  return { write: true, score }
}
