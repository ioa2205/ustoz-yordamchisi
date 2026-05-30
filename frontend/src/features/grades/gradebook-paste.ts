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
