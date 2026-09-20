'use client'

import { useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  FileText,
  MapPin,
  RefreshCw,
  RotateCw,
} from 'lucide-react'
import type { RiskLevel } from '@app/types'
import { Button, Empty, Pill, Plate, Problem, StatStrip } from '@/components/ua'
import { reasonOf, type AttentionReason } from '@/components/dashboard/model'
import { formatDayMonth, formatTime } from '@/lib/dates'
import { initialsOf } from '@/lib/initials'
import { useDayLabel } from '@/lib/use-day-label'
import { useRecomputeRisk } from '@/features/interventions/hooks'
import { useClassroom, useClassroomDashboard } from './hooks'
import { eventTopic, isFlagged, latestPerStudent, riskDigestQuery, useUpcomingLessons } from './class-pulse'

const LEVELS: Array<{ key: RiskLevel; tone: 'ok' | 'warn' | 'danger' | 'critical' }> = [
  { key: 'LOW', tone: 'ok' },
  { key: 'MEDIUM', tone: 'warn' },
  { key: 'HIGH', tone: 'danger' },
  { key: 'CRITICAL', tone: 'critical' },
]
const LEVEL_TONE: Record<RiskLevel, 'ok' | 'warn' | 'danger'> = {
  LOW: 'ok',
  MEDIUM: 'warn',
  HIGH: 'danger',
  CRITICAL: 'danger',
}

/**
 * A class at a glance (concept 22): the numbers, the next lesson, who needs
 * attention, the latest assignments and how risk is spread.
 */
export function ClassroomOverview({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.overview')
  const common = useTranslations('common')
  const dashboard = useClassroomDashboard(classroomId)
  const risk = useQuery(riskDigestQuery(classroomId))

  const latest = useMemo(() => latestPerStudent(risk.data?.items ?? []), [risk.data])
  const flagged = useMemo(
    () => latest.filter(isFlagged).sort((a, b) => b.composite - a.composite),
    [latest],
  )

  if (dashboard.isError) {
    return (
      <section className="ua-card">
        <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void dashboard.refetch()} />
      </section>
    )
  }

  const avg = dashboard.data?.avgGrade
  return (
    <>
      <StatStrip
        loading={dashboard.isLoading}
        items={[
          { key: 'pupils', label: t('statPupils'), value: dashboard.data?.studentCount ?? 0 },
          {
            key: 'avg',
            label: t('statAverage'),
            value: avg !== null && avg !== undefined ? Math.round(avg) : '—',
            unit: avg !== null && avg !== undefined ? '%' : undefined,
          },
          {
            key: 'attention',
            label: t('statAttention'),
            value: risk.isLoading ? '…' : flagged.length,
            tone: flagged.length > 0 ? 'warn' : undefined,
          },
        ]}
      />

      <div className="ua-split">
        <div className="ua-stack">
          <NextLesson classroomId={classroomId} />
          <RecentAssignments classroomId={classroomId} />
        </div>
        <div className="ua-stack">
          <Attention
            classroomId={classroomId}
            status={risk.isLoading ? 'loading' : risk.isError ? 'error' : 'ready'}
            flagged={flagged}
            scored={latest.length}
            onRetry={() => void risk.refetch()}
          />
          <RiskSpread classroomId={classroomId} latest={latest} />
        </div>
      </div>
    </>
  )
}

function NextLesson({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.overview')
  const common = useTranslations('common')
  const locale = useLocale()
  const dayLabel = useDayLabel()
  const classroom = useClassroom(classroomId).data
  const upcoming = useUpcomingLessons()
  const next = upcoming.byClass.get(classroomId)

  if (upcoming.status === 'loading') {
    return (
      <section className="ua-next ua-in" aria-busy="true" aria-label={t('nextEyebrow')}>
        <span className="ua-skel" style={{ width: '45%', height: 30, borderRadius: 10 }} />
        <span className="ua-skel" style={{ width: '35%', height: 16, marginTop: 14 }} />
        <div className="ua-next-actions" aria-hidden="true">
          <span className="ua-skel" style={{ height: 54, borderRadius: 13 }} />
          <span className="ua-skel" style={{ height: 54, borderRadius: 13 }} />
        </div>
      </section>
    )
  }

  if (upcoming.status === 'error') {
    return (
      <section className="ua-next ua-in" aria-labelledby="cls-next">
        <div className="ua-next-top">
          <h2 id="cls-next" className="uy-eyebrow">
            {t('nextEyebrow')}
          </h2>
        </div>
        <p className="ua-next-note">{t('nextError')}</p>
        <button type="button" className="ua-retry" onClick={upcoming.refetch}>
          <RotateCw size={16} aria-hidden="true" />
          {common('retry')}
        </button>
      </section>
    )
  }

  const prepare = new URLSearchParams({ classroomId })
  if (classroom?.subject) prepare.set('subject', classroom.subject)
  if (classroom?.gradeLevel) prepare.set('grade', classroom.gradeLevel)

  if (!next) {
    return (
      <section className="ua-next ua-in" aria-labelledby="cls-next">
        <div className="ua-next-top">
          <h2 id="cls-next" className="uy-eyebrow">
            {t('nextEyebrow')}
          </h2>
        </div>
        <div className="ua-next-body">
          <div>
            <p className="ua-next-time">{t('nextNoneTitle')}</p>
            <p className="ua-next-note">{t('nextNoneBody')}</p>
          </div>
          <span className="ua-next-plate" aria-hidden="true">
            <CalendarDays size={46} strokeWidth={1.5} />
          </span>
        </div>
        <div className="ua-next-actions">
          <Link href={`/lessons/new?${prepare}`} className="ua-next-btn">
            <FileText size={19} aria-hidden="true" />
            {t('prepare')}
          </Link>
          <Link href="/calendar" className="ua-next-btn" data-tone="quiet">
            <CalendarDays size={19} aria-hidden="true" />
            {t('openCalendar')}
          </Link>
        </div>
      </section>
    )
  }

  const topic = eventTopic(next.title, classroom?.name ?? '')
  if (topic) prepare.set('topic', topic)
  const start = new Date(next.startsAt)
  const end = new Date(next.endsAt)
  const now = Date.now() >= start.getTime()

  return (
    <section className="ua-next ua-in" aria-labelledby="cls-next">
      <div className="ua-next-top">
        <h2 id="cls-next" className="uy-eyebrow">
          {now ? t('nextNowEyebrow') : t('nextEyebrow')}
        </h2>
      </div>
      <div className="ua-next-body">
        <div>
          <p className="ua-next-time">
            {dayLabel(start, { time: false })} • {formatTime(start, locale)}–{formatTime(end, locale)}
          </p>
          <p className="ua-next-class">{topic ?? next.title}</p>
          {next.location ? (
            <p className="ua-next-room">
              <MapPin size={18} aria-hidden="true" />
              {next.location}
            </p>
          ) : null}
        </div>
        <span className="ua-next-plate" aria-hidden="true">
          <BookOpen size={48} strokeWidth={1.5} />
        </span>
      </div>
      <div className="ua-next-actions">
        <Link href={`/lessons/new?${prepare}`} className="ua-next-btn">
          <FileText size={19} aria-hidden="true" />
          {t('prepare')}
        </Link>
        <Link href="/live-class" className="ua-next-btn" data-tone="quiet">
          <AudioLines size={19} aria-hidden="true" />
          {t('scribe')}
        </Link>
      </div>
    </section>
  )
}

function Attention({
  classroomId,
  status,
  flagged,
  scored,
  onRetry,
}: {
  classroomId: string
  status: 'loading' | 'error' | 'ready'
  flagged: ReturnType<typeof latestPerStudent>
  scored: number
  onRetry: () => void
}) {
  const t = useTranslations('classroom.overview')
  const d = useTranslations('dashboard')
  const common = useTranslations('common')

  const reason = (value: AttentionReason | null) => {
    if (!value) return null
    switch (value.kind) {
      case 'missing':
        return d('attention.reason.missing', { count: value.count })
      case 'attendance':
        return d('attention.reason.attendance', { rate: value.rate })
      case 'grades':
        return d('attention.reason.grades')
      default:
        return d('attention.reason.work')
    }
  }

  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="cls-att">
      <div className="ua-card-head">
        <div>
          <h2 id="cls-att" className="ua-card-title">
            {t('attentionTitle')}
          </h2>
          <p className="ua-card-sub">{t('attentionSub')}</p>
        </div>
      </div>
      {status === 'loading' ? (
        <div className="ua-people" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="ua-skel-row">
              <span className="ua-skel" style={{ width: 44, height: 44, borderRadius: '50%' }} />
              <span style={{ flex: 1 }}>
                <span className="ua-skel" style={{ width: '55%' }} />
                <span className="ua-skel" style={{ width: '35%', height: 12, marginTop: 8 }} />
              </span>
            </div>
          ))}
        </div>
      ) : status === 'error' ? (
        <Problem title={d('attention.error')} retryLabel={common('retry')} onRetry={onRetry} />
      ) : flagged.length === 0 ? (
        <Empty
          tone={scored > 0 ? 'ok' : undefined}
          icon={<CircleCheck size={22} aria-hidden="true" />}
          title={scored > 0 ? t('attentionClearTitle') : t('noRiskTitle')}
          body={scored > 0 ? t('attentionClearBody') : t('noRiskBody')}
        />
      ) : (
        <>
          <ul className="ua-people">
            {flagged.slice(0, 5).map((score) => {
              const name = score.studentName?.trim() || '—'
              const average = (score.factors as { recentPerformance?: { average?: unknown } } | null)
                ?.recentPerformance?.average
              return (
                <li key={score.studentId}>
                  <Link href={`/students/${score.studentId}?classroomId=${classroomId}`}>
                    <span className="ua-initials" aria-hidden="true">
                      {initialsOf(name)}
                    </span>
                    <div>
                      <b>{name}</b>
                      {reasonOf(score) ? <small>{reason(reasonOf(score))}</small> : null}
                    </div>
                    {typeof average === 'number' && Number.isFinite(average) ? (
                      <span className="ua-score">
                        <span className="sr-only">{d('attention.average')} </span>
                        {Math.round(average)}%
                      </span>
                    ) : null}
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
          <Link href={`/classrooms/${classroomId}/interventions`} className="ua-card-link ua-gap-top">
            {t('attentionPlans')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  )
}

function RecentAssignments({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.overview')
  const types = useTranslations('classroom.assignmentType')
  const locale = useLocale()
  const dashboard = useClassroomDashboard(classroomId)
  const items = dashboard.data?.lastAssignments ?? []

  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="cls-asg">
      <div className="ua-card-head">
        <h2 id="cls-asg" className="ua-card-title">
          {t('assignmentsTitle')}
        </h2>
        {items.length > 0 ? (
          <Link href={`/classrooms/${classroomId}/assignments`} className="ua-card-link">
            {t('assignmentsAll')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      {dashboard.isLoading ? null : items.length === 0 ? (
        <Empty icon={<ClipboardList size={22} />} title={t('noAssignments')} body={t('noAssignmentsBody')} />
      ) : (
        <ul className="ua-list">
          {items.slice(0, 5).map((assignment) => (
            <li key={assignment.id} className="ua-row ua-mini-row">
              <div className="ua-row-main">
                <Plate kind="accent" size="sm">
                  <ClipboardList size={17} />
                </Plate>
                <div className="ua-row-text">
                  <span className="ua-row-title">{assignment.title}</span>
                  <span className="ua-row-sub">
                    {[
                      types(assignment.type),
                      assignment.dueAt ? t('due', { date: formatDayMonth(new Date(assignment.dueAt), locale) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </span>
                </div>
              </div>
              <span className="ua-row-cell ua-num-cell">{t('maxScore', { max: assignment.maxScore })}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RiskSpread({ classroomId, latest }: { classroomId: string; latest: ReturnType<typeof latestPerStudent> }) {
  const t = useTranslations('classroom.overview')
  const levels = useTranslations('classroom.risk.level')
  const dashboard = useClassroomDashboard(classroomId)
  const recompute = useRecomputeRisk(classroomId)

  // Refresh risk and the dashboard once the recompute job finishes.
  useEffect(() => {
    if (recompute.job?.status === 'completed') {
      recompute.refresh()
      recompute.reset()
    } else if (recompute.job?.status === 'failed') {
      recompute.reset()
    }
  }, [recompute.job?.status, recompute])

  const busy = recompute.isPending || recompute.job?.status === 'active' || recompute.job?.status === 'queued'
  const counts = LEVELS.map((level) => ({
    ...level,
    count: latest.filter((score) => (score.level ?? score.riskLevel) === level.key).length,
  }))
  const total = latest.length
  const changes = (dashboard.data?.recentRiskScoreDeltas ?? []).slice(0, 4)

  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="cls-risk">
      <div className="ua-card-head">
        <div>
          <h2 id="cls-risk" className="ua-card-title">
            {t('riskTitle')}
          </h2>
          <p className="ua-card-sub">{t('riskSub')}</p>
        </div>
      </div>

      {total === 0 ? (
        <p className="ua-hint">{t('noRiskBody')}</p>
      ) : (
        <>
          <div
            className="ua-riskbar"
            role="img"
            aria-label={counts.map((level) => `${levels(level.key)}: ${level.count}`).join(', ')}
          >
            {counts.map((level) =>
              level.count > 0 ? (
                <span key={level.key} data-tone={level.tone} style={{ flexGrow: level.count }} />
              ) : null,
            )}
          </div>
          <ul className="ua-legend">
            {counts.map((level) => (
              <li key={level.key}>
                <i data-tone={level.tone} aria-hidden="true" />
                {levels(level.key)}
                <b>{level.count}</b>
              </li>
            ))}
          </ul>
        </>
      )}

      {changes.length > 0 ? (
        <>
          <h3 className="ua-subhead">{t('recentChanges')}</h3>
          <ul className="ua-plain-list">
            {changes.map((change) => {
              const level = change.level ?? change.riskLevel
              return (
                <li key={change.id}>
                  <span>{change.studentName ?? '—'}</span>
                  <Pill tone={LEVEL_TONE[level]}>{levels(level)}</Pill>
                </li>
              )
            })}
          </ul>
        </>
      ) : null}

      <div className="ua-form-actions" data-start="">
        <Button
          size="sm"
          icon={<RefreshCw size={16} aria-hidden="true" className={busy ? 'ua-spin' : undefined} />}
          onClick={() => recompute.recompute()}
          disabled={busy}
        >
          {busy ? t('recomputing') : t('recompute')}
        </Button>
      </div>
    </section>
  )
}
