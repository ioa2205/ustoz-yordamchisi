'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@app/ui'

/**
 * A copyable identifier rendered in mono — request-ids, IPs, job-ids, user-ids.
 * Operators live and die by copy-pasting these into incidents, so every id in
 * the console is one click (or Enter) away from the clipboard, with a brief
 * success tick. Falls back silently if the Clipboard API is unavailable.
 */
export function CopyId({
  value,
  display,
  copyLabel,
  truncate = false,
  className,
}: {
  value: string
  /** Optional shorter label to show instead of the full value. */
  display?: string
  /** Accessible label for the copy affordance (i18n'd by the caller). */
  copyLabel?: string
  truncate?: boolean
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      // Clipboard blocked (insecure context / permissions) — no-op.
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      title={value}
      aria-label={copyLabel ?? value}
      className={cn(
        'group inline-flex max-w-full items-center gap-1.5 rounded-xs font-mono text-[0.75rem] leading-none text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <span className={cn(truncate && 'truncate')}>{display ?? value}</span>
      {copied ? (
        <Check className="size-3.5 shrink-0 text-success" aria-hidden />
      ) : (
        <Copy
          className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-60"
          aria-hidden
        />
      )}
    </button>
  )
}
