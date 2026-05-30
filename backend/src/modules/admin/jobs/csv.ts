/** Minimal RFC-4180 CSV serialization (no external dependency). */

const escapeCell = (value: unknown): string => {
  const str = value === null || value === undefined ? '' : String(value)
  return `"${str.replace(/"/g, '""')}"`
}

export function toCsvLine(cells: unknown[]): string {
  return cells.map(escapeCell).join(',')
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [toCsvLine(headers), ...rows.map((r) => toCsvLine(r))].join('\n')
}
