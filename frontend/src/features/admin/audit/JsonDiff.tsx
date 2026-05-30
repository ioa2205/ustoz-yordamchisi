'use client'

/**
 * Minimal before/after diff for audit entries. Compares top-level keys of two
 * objects and colours added (green) / removed (red) / changed (amber) rows.
 * Deliberately tiny — no diff library for one page (architecture guidance).
 */
function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

function render(v: unknown): string {
  if (v === undefined) return '∅'
  if (typeof v === 'string') return v
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

export function JsonDiff({ before, after }: { before: unknown; after: unknown }) {
  const b = asRecord(before)
  const a = asRecord(after)
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).sort()

  if (keys.length === 0) {
    return <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">{render(after ?? before)}</pre>
  }

  return (
    <div className="space-y-1 rounded bg-muted/50 p-2 font-mono text-xs">
      {keys.map((k) => {
        const inB = k in b
        const inA = k in a
        const changed = inB && inA && JSON.stringify(b[k]) !== JSON.stringify(a[k])
        const tone = !inB ? 'text-emerald-600' : !inA ? 'text-red-600' : changed ? 'text-amber-600' : 'text-muted-foreground'
        return (
          <div key={k} className={tone}>
            <span className="font-medium">{k}</span>:{' '}
            {changed ? (
              <>
                <span className="line-through opacity-70">{render(b[k])}</span> → {render(a[k])}
              </>
            ) : (
              render(inA ? a[k] : b[k])
            )}
          </div>
        )
      })}
    </div>
  )
}
