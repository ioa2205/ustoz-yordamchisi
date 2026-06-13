import { cn } from '../lib/cn'

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      // `.skeleton` (tokens.css) provides the muted fill + a sweeping shimmer
      // that is disabled under prefers-reduced-motion.
      className={cn('skeleton rounded-md', className)}
      aria-hidden="true"
      {...props}
    />
  )
}
