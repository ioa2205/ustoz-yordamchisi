'use client'

import Link from 'next/link'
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
import { formatRelativeTime } from './format'

export interface ContentCardProps {
  href: string
  title: string
  subtitle?: string | null | undefined
  tags?: string[] | undefined
  updatedAt?: string | null | undefined
  badge?: string | null | undefined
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
  isFavorite,
  onFavoriteToggle,
  onDelete,
  onDuplicate,
}: ContentCardProps) {
  const tc = useTranslations('content.common')

  return (
    <Card className="group relative h-full border-border transition-all hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-[var(--shadow-panel)]">
      <CardContent className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={href}
            className="line-clamp-2 flex-1 font-display text-base font-medium leading-snug tracking-[-0.01em] outline-none transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            {title || tc('untitled')}
          </Link>
          <div className="flex shrink-0 items-center gap-1">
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
                className="size-7"
              >
                <Heart
                  className={cn(
                    'size-4',
                    isFavorite ? 'fill-accent-600 text-accent-600' : 'text-muted-foreground',
                  )}
                />
              </Button>
            ) : null}
            {(onDelete || onDuplicate) ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="More actions"
                    className="size-7"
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
          <div className="flex flex-wrap gap-1">
            {badge ? (
              <Badge variant="outline" className="text-xs">
                {badge}
              </Badge>
            ) : null}
            {(tags ?? []).slice(0, 2).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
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
