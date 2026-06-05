interface LogoProps {
  label?: string
  className?: string
  /** Hide the wordmark, show only the mark (e.g. tight spaces). */
  markOnly?: boolean
}

/**
 * Brand lockup: an accent "open book" mark plus the wordmark. Pure inline SVG
 * so it costs nothing on the network and inherits theme colors. Server-safe.
 */
export function Logo({ label = 'Ustoz Yordamchisi', className, markOnly = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden role="img">
        <rect width="28" height="28" rx="8" fill="hsl(var(--accent))" />
        <path
          d="M8 9.2c0 0 2.2-1.1 6 1v9.6c-3.8-2.1-6-1-6-1V9.2Z"
          fill="white"
          fillOpacity="0.85"
        />
        <path
          d="M20 9.2c0 0-2.2-1.1-6 1v9.6c3.8-2.1 6-1 6-1V9.2Z"
          fill="white"
        />
      </svg>
      {!markOnly && <span className="font-serif text-lg tracking-tight text-foreground">{label}</span>}
    </span>
  )
}
