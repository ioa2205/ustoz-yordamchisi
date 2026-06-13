import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, cn } from '@app/ui'
import { Reveal } from '@/lib/motion'

/**
 * The content column for a settings sub-page. The global "Settings" masthead and
 * the section rail live in the settings layout; this renders the active section's
 * own header (a calm display-serif title + description) and its cards, with one
 * orchestrated reveal so the section springs in beneath the masthead.
 */
export function SettingsPageShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Reveal className="flex flex-col gap-6" delay={0.04}>
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.01em]">
          {title}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </Reveal>
  )
}

/**
 * A titled panel inside a settings section. Hairline-bordered, warm surface, and
 * an optional supporting line — the calm "color-block first, shadow rare" device
 * (plan.md §2.6).
 */
export function SettingsCard({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: string
  description?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={className}>
      {title || actions ? (
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="min-w-0 space-y-1.5">
            {title ? <CardTitle className="text-base">{title}</CardTitle> : null}
            {description ? <CardDescription>{description}</CardDescription> : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </CardHeader>
      ) : null}
      <CardContent className={cn(!title && !actions && 'pt-6')}>{children}</CardContent>
    </Card>
  )
}
