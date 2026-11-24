'use client'

import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { Assignment } from '@app/types'
import {
  Chip,
  IconButton,
  Menu,
  MenuGap,
  MenuItem,
  Switch,
} from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'

export interface AssignmentRowProps {
  assignment: Assignment
  onEdit: (assignment: Assignment) => void
  onDelete: (assignment: Assignment) => void
  onTogglePublished: (assignment: Assignment, published: boolean) => void
}

export function AssignmentRow({
  assignment,
  onEdit,
  onDelete,
  onTogglePublished,
}: AssignmentRowProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  const dueText = assignment.dueAt
    ? t('plan.assignment.dueShort', {
        date: formatDayMonth(new Date(assignment.dueAt), locale),
      })
    : t('plan.assignment.noDue')
  const scoreText = t('plan.assignment.maxScore', { max: assignment.maxScore })
  const typeLabel = t(`plan.assignment.types.${assignment.type}`)

  return (
    <li className="yd-asg-row">
      <div className="yd-asg-main">
        <div className="yd-asg-title-line">
          <button
            type="button"
            className="yd-asg-title-btn"
            onClick={() => onEdit(assignment)}
          >
            {assignment.title}
          </button>
          <Chip tone="neutral">{typeLabel}</Chip>
        </div>
        <div className="yd-asg-mobile-meta">
          <span>{dueText}</span>
          <span>·</span>
          <span>{scoreText}</span>
          <span>·</span>
          <span>
            {assignment.isPublished
              ? t('plan.assignment.published')
              : t('plan.assignment.draft')}
          </span>
        </div>
      </div>

      <span className="yd-asg-col">{dueText}</span>
      <span className="yd-asg-col">{scoreText}</span>

      <div className="yd-asg-end">
        <span className="yd-asg-pub">
          <Switch
            checked={assignment.isPublished}
            onCheckedChange={(checked) => onTogglePublished(assignment, checked)}
            aria-label={t('plan.assignment.publishAria', { title: assignment.title })}
          />
          <span className="yd-asg-pub-label">
            {assignment.isPublished
              ? t('plan.assignment.published')
              : t('plan.assignment.draft')}
          </span>
        </span>

        <Menu
          trigger={
            <IconButton
              tone="ghost"
              size="sm"
              label={t('plan.assignment.more', { title: assignment.title })}
              icon={<MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />}
            />
          }
        >
          <MenuItem
            icon={<Pencil size={15} strokeWidth={1.75} aria-hidden="true" />}
            onSelect={() => onEdit(assignment)}
          >
            {t('plan.assignment.edit')}
          </MenuItem>
          <MenuGap />
          <MenuItem
            tone="danger"
            icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
            onSelect={() => onDelete(assignment)}
          >
            {t('plan.assignment.delete')}
          </MenuItem>
        </Menu>
      </div>
    </li>
  )
}
