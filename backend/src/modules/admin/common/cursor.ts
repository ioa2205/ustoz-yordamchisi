/**
 * Opaque keyset-pagination cursors for admin list endpoints. A cursor encodes a
 * `(timestamp, id)` pair so pagination is stable under concurrent inserts.
 */

export function encodeCursor(at: Date | string, id: string): string {
  const iso = typeof at === 'string' ? at : at.toISOString()
  return Buffer.from(`${iso}|${id}`, 'utf8').toString('base64url')
}

export function decodeCursor(cursor: string): { at: string; id: string } | null {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8')
    const idx = raw.indexOf('|')
    if (idx < 0) return null
    return { at: raw.slice(0, idx), id: raw.slice(idx + 1) }
  } catch {
    return null
  }
}
