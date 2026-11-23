'use client'

import { MoreHorizontal, Trash2, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Avatar,
  Chip,
  IconButton,
  Menu,
  MenuGap,
  MenuItem,
  MenuLink,
} from '@/components/desk'
import { routes } from '@/lib/routes'
import type { EnrichedStudent } from '../students-model'

export function StudentRow({
  classroomId,
  item,
  onOpenDrawer,
  onRemove,
}: {
  classroomId: string
  item: EnrichedStudent
  onOpenDrawer: (studentId: string) => void
  onRemove: (item: EnrichedStudent) => void
}) {
  const t = useTranslations('app')
  const { student, riskLevel, attendancePct, averagePct } = item

  const parent =
    student.parentEmail ?? student.parentPhoneE164 ?? student.parentPhone ?? null
  const contact =
    student.email ?? (parent ? t('students.parentShort', { contact: parent }) : null)
  const profileHref = routes.student(student.id, { classroomId })

  const riskBadge =
    riskLevel === 'HIGH' || riskLevel === 'CRITICAL' ? (
      <Chip tone="amber" dot>
        {t(`students.risk.${riskLevel}`)}
      </Chip>
    ) : riskLevel === 'MEDIUM' ? (
      <Chip tone="neutral">{t(`students.risk.${riskLevel}`)}</Chip>
    ) : null

  return (
    <li className="yd-student-row">
      <div className="yd-student-main">
        <Avatar
          name={student.fullName}
          src={student.avatarUrl ?? student.avatar}
          size="md"
        />
        <div className="yd-student-ident">
          <button
            type="button"
            className="yd-student-btn"
            aria-label={t('students.openDrawer', { name: student.fullName })}
            onClick={() => onOpenDrawer(student.id)}
          >
            {student.fullName}
          </button>
          <span className="yd-student-sub">
            {contact ?? t('students.noContact')}
          </span>
          <div className="yd-student-mobile-metrics">
            <span>
              {t('students.colAttendance')}:{' '}
              {attendancePct !== null ? `${attendancePct}%` : '—'}
            </span>
            <span>
              {t('students.colAverage')}:{' '}
              {averagePct !== null ? `${averagePct}%` : '—'}
            </span>
            {riskBadge}
          </div>
        </div>
      </div>

      <span className="yd-student-metric">
        {attendancePct !== null ? (
          `${attendancePct}%`
        ) : (
          <span className="yd-student-metric-muted">—</span>
        )}
      </span>

      <span className="yd-student-metric">
        {averagePct !== null ? (
          `${averagePct}%`
        ) : (
          <span className="yd-student-metric-muted">—</span>
        )}
      </span>

      <div className="yd-student-risk">{riskBadge}</div>

      <Menu
        trigger={
          <IconButton
            size="sm"
            tone="ghost"
            label={t('students.moreActions', { name: student.fullName })}
            icon={<MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />}
          />
        }
      >
        <MenuItem
          icon={<UserRound size={16} strokeWidth={1.75} aria-hidden="true" />}
          onSelect={() => onOpenDrawer(student.id)}
        >
          {t('students.openDrawer', { name: student.fullName })}
        </MenuItem>
        <MenuLink
          href={profileHref}
          icon={<UserRound size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('students.openProfile')}
        </MenuLink>
        <MenuGap />
        <MenuItem
          tone="danger"
          icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
          onSelect={() => onRemove(item)}
        >
          {t('students.remove')}
        </MenuItem>
      </Menu>
    </li>
  )
}
