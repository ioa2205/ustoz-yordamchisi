'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { Heart, MoreVertical, Copy, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  Card,
  CardContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  cn,
} from '@app/ui'
import { spring } from '@/lib/motion'
import { formatRelativeTime } from './format'

/** Calm categorical tints for the optional type-icon chip (coral stays AI-only). */
export type ContentAccentKey = 'indigo' | 'teal' | 'amber' | 'green' | 'neutral'

const ACCENT_CHIP: Record<ContentAccentKey, string> = {
  indigo: 'bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200',
  teal: 'bg-tertiary-100 text-tertiary-700 dark:bg-tertiary-900/40 dark:text-tertiary-200',
  amber: 'bg-warning/15 text-warning',
  green: 'bg-success/15 text-success',
  neutral: 'bg-secondary text-muted-foreground',
}

const ACCENT_SPINE: Record<ContentAccentKey, string> = {
  indigo: 'bg-accent-400',
  teal: 'bg-tertiary-400',
  amber: 'bg-warning',
  green: 'bg-success',
  neutral: 'bg-transparent',
}

export interface ContentCardProps {
  href: string
  title: string
  subtitle?: string | null | undefined
  tags?: string[] | undefined
  updatedAt?: string | null | undefined
  badge?: string | null | undefined
  /** Small leading glyph (e.g. the content-type icon) shown in a tinted chip. */
  icon?: ReactNode | undefined
  /** Categorical hue for the icon chip + left spine. Defaults to neutral. */
  accentKey?: ContentAccentKey | undefined
  isFavorite?: boolean | undefined
  onFavoriteToggle?: (() => void) | undefined
  onDelete?: (() => void) | undefined
  onDuplicate?: (() => void) | undefined
}

export function ContentCard({
  href,
  title,
  subtitle,
  tags,
  updatedAt,
  badge,
  icon,
  accentKey = 'neutral',
  isFavorite,
  onFavoriteToggle,
  onDelete,
  onDuplicate,
}: ContentCardProps) {
  const tc = useTranslations('content.common')
  const reduce = useReducedMotion()

  return (
    <Card className="group relative h-full overflow-hidden border-border transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-[var(--shadow-panel)] focus-within:border-accent-300">
      {/* Left categorical spine — appears on hover for non-neutral types. */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-0 left-0 w-1 origin-top scale-y-0 transition-transform duration-200 group-hover:scale-y-100 group-focus-within:scale-y-100',
          ACCENT_SPINE[accentKey],
        )}
      />
      <CardContent className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          {icon ? (
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md [&>svg]:size-4',
                ACCENT_CHIP[accentKey],
              )}
            >
              {icon}
            </span>
          ) : null}
          <Link
            href={href}
            className="line-clamp-2 min-w-0 flex-1 self-center font-display text-base font-medium leading-snug tracking-[-0.01em] outline-none transition-colors hover:text-accent focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {title || tc('untitled')}
          </Link>
          <div className="relative z-10 flex shrink-0 items-center gap-1">
            {onFavoriteToggle ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={isFavorite ? tc('unfavorite') : tc('favorite')}
                aria-pressed={Boolean(isFavorite)}
                onClick={(e) => {
                  e.preventDefault()
                  onFavoriteToggle()
                }}
                className="size-8"
              >
                <motion.span
                  key={isFavorite ? 'on' : 'off'}
                  initial={reduce ? false : { scale: isFavorite ? 0.4 : 1 }}
                  animate={{ scale: 1 }}
                  transition={spring.bouncy}
                  className="inline-flex"
                >
                  <Heart
                    className={cn(
                      'size-[1.05rem] transition-colors',
                      isFavorite
                        ? 'fill-accent-500 text-accent-500'
                        : 'text-muted-foreground group-hover:text-foreground',
                    )}
                  />
                </motion.span>
              </Button>
            ) : null}
            {onDelete || onDuplicate ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={tc('moreActions')}
                    className="size-8"
                  >
                    <MoreVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {onDuplicate ? (
                    <DropdownMenuItem onSelect={onDuplicate}>
                      <Copy className="mr-2 size-4" />
                      {tc('duplicate')}
                    </DropdownMenuItem>
                  ) : null}
                  {onDelete ? (
                    <DropdownMenuItem
                      onSelect={onDelete}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 size-4" />
                      {tc('delete')}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>

        {subtitle ? (
          <p className="line-clamp-1 text-xs text-muted-foreground">{subtitle}</p>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {badge ? (
              <Badge variant="outline" className="text-xs font-normal">
                {badge}
              </Badge>
            ) : null}
            {(tags ?? []).slice(0, 2).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs font-normal">
                {tag}
              </Badge>
            ))}
          </div>
          {updatedAt ? (
            <span className="shrink-0 font-mono text-[0.65rem] uppercase tracking-[0.08em] text-muted-foreground">
              {tc('updatedAt', { date: formatRelativeTime(updatedAt) })}
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
