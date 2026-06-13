import { Sparkles } from 'lucide-react'
import { cx } from './cx'

/**
 * The floating coral "AI" marker that sits on a generative artifact. The one
 * sanctioned way coral lands on a product screenshot, so the AI-only discipline
 * stays auditable (DESIGN_GUIDE / coral rule).
 */
export function AiBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full bg-ai-soft px-3 py-1.5 text-[0.72rem] font-semibold text-ai-strong shadow-[var(--shadow-panel)] ring-1 ring-ai/20',
        className,
      )}
    >
      <Sparkles className="size-3.5" aria-hidden />
      AI
    </span>
  )
}
