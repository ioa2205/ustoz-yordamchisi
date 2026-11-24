'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  MessageSquarePlus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { studentNoteCategories } from '@app/zod-schemas/academic'
import type {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  CommunicationLog,
  Intervention,
  InterventionStatus,
  LearningGoal,
  LearningGoalStatus,
  RiskLevel,
  Student,
  StudentNote,
  StudentNoteCategory,
} from '@app/types'
import {
  Avatar,
  Button,
  Card,
  CardHead,
  Chip,
  Empty,
  IconButton,
  LinkButton,
  LoadingRows,
  Mark,
  Menu,
  MenuItem,
  Note,
  PageHead,
  Problem,
  Progress,
  Segmented,
  StatRow,
  Textarea,
  type ChipTone,
  type Crumb,
  type StatItem,
} from '@/components/desk'
import {
  DEFAULT_THRESHOLDS,
  heatTone,
} from '@/features/grades/gradebook-compute'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { useWhen } from '@/lib/use-when'
import type { ProfileResultItem, ProfileStandardItem } from './fixtures'
import { GoalDialog, type GoalFormPayload } from './parts/GoalDialog'
import { LogContactDialog, type LogContactPayload } from './parts/LogContactDialog'

const ATT_TONE: Record<AttendanceStatus, ChipTone> = {
  PRESENT: 'green',
  LATE: 'neutral',
  ABSENT: 'red',
  EXCUSED: 'sky',
}

const SUPPORT_TONE: Record<InterventionStatus, ChipTone> = {
  SUGGESTED: 'amber',
  PLANNED: 'neutral',
  IN_PROGRESS: 'sky',
  COMPLETED: 'green',
  CANCELLED: 'neutral',
}

export interface StudentProfileContentProps {
  status: 'loading' | 'ready' | 'not-found' | 'error'
  student: Student | null
  classroom: Classroom | null
  classId: string | undefined
  lookingUpClass: boolean
  riskLevel: RiskLevel | undefined
  results: ProfileResultItem[]
  resultsLoading: boolean
  attendance: AttendanceRecord[]
  attendanceLoading: boolean
  standards: ProfileStandardItem[]
  interventions: Intervention[]
  interventionsLoading: boolean
  goals: LearningGoal[]
  goalsLoading: boolean
  notes: StudentNote[]
  notesLoading: boolean
  communication: CommunicationLog[]
  communicationLoading: boolean
  onRetry: () => void

  suggestBusy: boolean
  suggestFailed: boolean
  onSuggestSupport: () => void
  onRetrySuggest: () => void

  addingNote: boolean
  onAddNote: (category: StudentNoteCategory, body: string) => Promise<void> | void
  onDeleteNote: (noteId: string) => void

  goalOpen: boolean
  onGoalOpenChange: (open: boolean) => void
  savingGoal: boolean
  onCreateGoal: (payload: GoalFormPayload) => Promise<void> | void
  onUpdateGoalStatus: (goalId: string, status: LearningGoalStatus) => void

  contactOpen: boolean
  onContactOpenChange: (open: boolean) => void
  savingContact: boolean
  onLogContact: (payload: LogContactPayload) => Promise<void> | void
}

function parseLocalDate(iso: string): Date {
  const parts = iso.slice(0, 10).split('-').map(Number)
  const y = parts[0] ?? 2026
  const m = parts[1] ?? 1
  const d = parts[2] ?? 1
  return new Date(y, m - 1, d)
}

export function StudentProfileContent({
  status,
  student,
  classroom,
  classId,
  lookingUpClass,
  riskLevel,
  results,
  resultsLoading,
  attendance,
  attendanceLoading,
  standards,
  interventions,
  interventionsLoading,
  goals,
  goalsLoading,
  notes,
  notesLoading,
  communication,
  communicationLoading,
  onRetry,
  suggestBusy,
  suggestFailed,
  onSuggestSupport,
  onRetrySuggest,
  addingNote,
  onAddNote,
  onDeleteNote,
  goalOpen,
  onGoalOpenChange,
  savingGoal,
  onCreateGoal,
  onUpdateGoalStatus,
  contactOpen,
  onContactOpenChange,
  savingContact,
  onLogContact,
}: StudentProfileContentProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const when = useWhen()

  const [showAllResults, setShowAllResults] = useState(false)
  const [showAllAttendance, setShowAllAttendance] = useState(false)
  const [noteCategory, setNoteCategory] = useState<StudentNoteCategory>('GENERAL')
  const [noteBody, setNoteBody] = useState('')

  if (status === 'loading') {
    return (
      <div className="yd-profile-page">
        <Card>
          <LoadingRows rows={6} label={t('common.loading')} />
        </Card>
      </div>
    )
  }

  if (status === 'not-found' || status === 'error' || !student) {
    return (
      <div className="yd-profile-page">
        <PageHead
          size="compact"
          crumbs={[
            { label: t('students.profile.crumbsClasses'), href: routes.classes() },
            { label: '…' },
          ]}
          crumbsLabel={t('kit.breadcrumbs')}
          title={
            status === 'not-found'
              ? t('students.profile.notFoundTitle')
              : t('students.profile.errorTitle')
          }
          actions={
            <LinkButton href={routes.classes()} tone="quiet">
              {t('students.profile.backToClasses')}
            </LinkButton>
          }
        />
        <Card>
          <Problem
            title={
              status === 'not-found'
                ? t('students.profile.notFoundTitle')
                : t('students.profile.errorTitle')
            }
            retryLabel={status === 'error' ? t('common.retry') : undefined}
            onRetry={status === 'error' ? onRetry : undefined}
          />
        </Card>
      </div>
    )
  }

  const parent =
    student.parentEmail ?? student.parentPhoneE164 ?? student.parentPhone ?? null
  const classLabel = classroom
    ? classroom.subject &&
      !classroom.name.toLowerCase().includes(classroom.subject.toLowerCase())
      ? `${classroom.name} · ${classroom.subject}`
      : classroom.name
    : null

  const crumbs: Crumb[] = [
    { label: t('students.profile.crumbsClasses'), href: routes.classes() },
    ...(classId && classLabel ? [{ label: classLabel, href: routes.class(classId) }] : []),
    ...(classId
      ? [{ label: t('students.profile.crumbsStudents'), href: routes.classStudents(classId) }]
      : []),
    { label: student.fullName },
  ]

  const graded = results.filter((row) => row.pct !== null)
  const averagePct =
    graded.length > 0
      ? Math.round(graded.reduce((sum, row) => sum + (row.pct ?? 0), 0) / graded.length)
      : null

  const presentish = attendance.filter(
    (row) => row.status === 'PRESENT' || row.status === 'LATE',
  ).length
  const attendanceRate =
    attendance.length > 0 ? Math.round((presentish / attendance.length) * 100) : null

  const attCounts = {
    PRESENT: attendance.filter((r) => r.status === 'PRESENT').length,
    LATE: attendance.filter((r) => r.status === 'LATE').length,
    ABSENT: attendance.filter((r) => r.status === 'ABSENT').length,
    EXCUSED: attendance.filter((r) => r.status === 'EXCUSED').length,
  }

  const statItems: StatItem[] = [
    {
      key: 'average',
      label: t('students.profile.statAverage'),
      value: averagePct !== null ? averagePct : '—',
      unit: averagePct !== null ? '%' : undefined,
    },
    {
      key: 'submitted',
      label: t('students.profile.statSubmitted'),
      value: graded.length,
      unit: `/ ${results.length}`,
    },
    {
      key: 'attendance',
      label: t('students.profile.statAttendance'),
      value: attendanceRate !== null ? attendanceRate : '—',
      unit: attendanceRate !== null ? '%' : undefined,
    },
    {
      key: 'risk',
      label: t('students.profile.statRisk'),
      value: riskLevel ? t(`students.risk.${riskLevel}`) : t('students.profile.riskNone'),
      tone:
        riskLevel === 'HIGH' || riskLevel === 'CRITICAL'
          ? 'amber'
          : riskLevel === 'LOW'
            ? 'green'
            : 'default',
    },
  ]

  const shownResults = showAllResults ? results : results.slice(0, 8)
  const sortedAttendance = [...attendance].sort((a, b) =>
    b.date.localeCompare(a.date),
  )
  const shownAttendance = showAllAttendance
    ? sortedAttendance
    : sortedAttendance.slice(0, 8)

  const studentInterventions = interventions
    .filter((item) => item.studentId === student.id && item.status !== 'CANCELLED')
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))

  async function handleNoteSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = noteBody.trim()
    if (!trimmed) return
    await onAddNote(noteCategory, trimmed)
    setNoteBody('')
  }

  return (
    <div className="yd-profile-page">
      <PageHead
        crumbs={crumbs}
        crumbsLabel={t('kit.breadcrumbs')}
        lead={
          <Avatar
            name={student.fullName}
            src={student.avatarUrl ?? student.avatar}
            size="lg"
          />
        }
        title={student.fullName}
        soft={classLabel ?? undefined}
        sub={
          <span className="yd-profile-sub">
            {student.email ? <span>{student.email}</span> : null}
            {student.email ? <span>·</span> : null}
            <span>
              {parent
                ? t('students.parentShort', { contact: parent })
                : t('students.profile.parentNo')}
            </span>
            {riskLevel === 'HIGH' || riskLevel === 'CRITICAL' ? (
              <Chip tone="amber" dot>
                {t(`students.risk.${riskLevel}`)}
              </Chip>
            ) : riskLevel === 'MEDIUM' ? (
              <Chip tone="neutral">{t(`students.risk.${riskLevel}`)}</Chip>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button
              tone="quiet"
              icon={<MessageSquarePlus size={16} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => onContactOpenChange(true)}
            >
              {t('students.profile.logContact')}
            </Button>
            {classId ? (
              <Button
                tone="assist"
                loading={suggestBusy}
                disabled={suggestBusy}
                onClick={onSuggestSupport}
              >
                {suggestBusy
                  ? t('students.profile.suggesting')
                  : t('students.profile.suggestSupport')}
              </Button>
            ) : null}
          </>
        }
      />

      {!classId && !lookingUpClass ? (
        <Card>
          <Empty
            title={t('students.profile.noClassTitle')}
            body={t('students.profile.noClassBody')}
          />
        </Card>
      ) : (
        <StatRow items={statItems} loading={resultsLoading && Boolean(classId)} />
      )}

      <div className="yd-profile-grid">
        <div className="yd-profile-col">
          {classId ? (
            <Card as="section" aria-labelledby="st-profile-results">
              <CardHead
                titleId="st-profile-results"
                title={t('students.profile.resultsTitle')}
                actions={
                  <LinkButton
                    href={routes.classJournal(classId, { view: 'marks' })}
                    tone="text"
                    size="sm"
                  >
                    {t('students.profile.openJournal')}
                  </LinkButton>
                }
              />

              {resultsLoading ? (
                <LoadingRows rows={4} label={t('common.loading')} />
              ) : results.length === 0 ? (
                <Empty
                  title={t('students.profile.noResultsTitle')}
                  body={t('students.profile.noResultsBody')}
                />
              ) : (
                <>
                  <div className="yd-profile-table-wrap">
                    <table className="yd-profile-table">
                      <thead>
                        <tr>
                          <th scope="col">{t('students.profile.colTask')}</th>
                          <th scope="col">{t('students.profile.colDate')}</th>
                          <th scope="col" className="yd-num">
                            {t('students.profile.colResult')}
                          </th>
                          <th scope="col" className="yd-num">
                            {t('students.profile.colClassAvg')}
                          </th>
                          <th scope="col" className="yd-num">
                            {t('students.profile.colDiff')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {shownResults.map((row) => {
                          const diff =
                            row.pct !== null && row.classAvg !== null
                              ? row.pct - row.classAvg
                              : null
                          return (
                            <tr key={row.assignment.id}>
                              <td className="yd-profile-task-cell">
                                {row.assignment.title}
                              </td>
                              <td className="yd-profile-muted">
                                {row.date
                                  ? formatDayMonth(new Date(row.date), locale)
                                  : '—'}
                              </td>
                              <td className="yd-num">
                                {row.grade?.score !== null &&
                                row.grade?.score !== undefined ? (
                                  <Mark
                                    score={row.grade.score}
                                    maxScore={row.assignment.maxScore}
                                    tone={heatTone(
                                      row.grade.score,
                                      row.assignment.maxScore,
                                      DEFAULT_THRESHOLDS,
                                    )}
                                    showMax
                                  />
                                ) : (
                                  <Chip tone="neutral">
                                    {t('students.profile.notSubmitted')}
                                  </Chip>
                                )}
                              </td>
                              <td className="yd-num yd-profile-muted">
                                {row.classAvg !== null ? `${row.classAvg}%` : '—'}
                              </td>
                              <td className="yd-num">
                                {diff === null ? (
                                  <span className="yd-profile-muted">—</span>
                                ) : (
                                  <span
                                    className="yd-profile-diff"
                                    data-tone={diff >= 0 ? 'up' : 'down'}
                                  >
                                    {diff >= 0 ? (
                                      <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
                                    ) : (
                                      <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
                                    )}
                                    {diff > 0 ? `+${diff}` : diff}%
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  {results.length > 8 && !showAllResults ? (
                    <div className="yd-profile-card-foot">
                      <Button
                        tone="quiet"
                        size="sm"
                        onClick={() => setShowAllResults(true)}
                      >
                        {t('students.profile.showAllResults', { count: results.length })}
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </Card>
          ) : null}

          {standards.length > 0 ? (
            <Card as="section" aria-labelledby="st-profile-standards">
              <CardHead
                titleId="st-profile-standards"
                title={t('students.profile.standardsTitle')}
              />
              <ul className="yd-profile-plain-list">
                {standards.map((item) => (
                  <li key={item.id} className="yd-profile-std-row">
                    <span>
                      {[item.code, item.title].filter(Boolean).join(' · ')}
                    </span>
                    {item.masteryLevel ? (
                      <Chip
                        tone={
                          item.masteryLevel === 'PROFICIENT' ||
                          item.masteryLevel === 'ADVANCED'
                            ? 'green'
                            : 'neutral'
                        }
                      >
                        {t(`students.profile.mastery.${item.masteryLevel}`)}
                      </Chip>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card as="section" aria-labelledby="st-profile-attendance">
            <CardHead
              titleId="st-profile-attendance"
              title={t('students.profile.attendanceTitle')}
              sub={
                attendance.length > 0
                  ? [
                      attendanceRate !== null
                        ? t('students.profile.presentRate', { rate: attendanceRate })
                        : null,
                      t('students.profile.recordsCount', { count: attendance.length }),
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : undefined
              }
              actions={
                classId ? (
                  <LinkButton
                    href={routes.classJournal(classId, { view: 'attendance' })}
                    tone="text"
                    size="sm"
                  >
                    {t('students.profile.openAttendance')}
                  </LinkButton>
                ) : null
              }
            />

            {attendanceLoading ? (
              <LoadingRows rows={3} label={t('common.loading')} />
            ) : sortedAttendance.length === 0 ? (
              <p className="yd-hint">{t('students.profile.noAttendance')}</p>
            ) : (
              <>
                <div className="yd-profile-att-summary">
                  <Chip tone="green">
                    {t('students.drawer.attendancePresent', { count: attCounts.PRESENT })}
                  </Chip>
                  <Chip tone="neutral">
                    {t('students.drawer.attendanceLate', { count: attCounts.LATE })}
                  </Chip>
                  <Chip tone="red">
                    {t('students.drawer.attendanceAbsent', { count: attCounts.ABSENT })}
                  </Chip>
                  <Chip tone="sky">
                    {t('students.drawer.attendanceExcused', { count: attCounts.EXCUSED })}
                  </Chip>
                </div>

                <ul className="yd-profile-att-list">
                  {shownAttendance.map((record) => (
                    <li key={record.id} className="yd-profile-att-row">
                      <span>{formatDayMonth(parseLocalDate(record.date), locale)}</span>
                      <Chip tone={ATT_TONE[record.status]}>
                        {t(`students.profile.attStatus.${record.status}`)}
                      </Chip>
                    </li>
                  ))}
                </ul>

                {sortedAttendance.length > 8 && !showAllAttendance ? (
                  <div className="yd-profile-card-foot">
                    <Button
                      tone="quiet"
                      size="sm"
                      onClick={() => setShowAllAttendance(true)}
                    >
                      {t('students.profile.showAllAttendance', {
                        count: sortedAttendance.length,
                      })}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </Card>

          <Card as="section" aria-labelledby="st-profile-comm">
            <CardHead
              titleId="st-profile-comm"
              title={t('students.profile.communicationTitle')}
              actions={
                <Button
                  tone="quiet"
                  size="sm"
                  icon={
                    <MessageSquarePlus size={15} strokeWidth={1.75} aria-hidden="true" />
                  }
                  onClick={() => onContactOpenChange(true)}
                >
                  {t('students.profile.logContact')}
                </Button>
              }
            />

            {communicationLoading ? (
              <LoadingRows rows={3} label={t('common.loading')} />
            ) : communication.length === 0 ? (
              <p className="yd-hint">{t('students.profile.communicationEmpty')}</p>
            ) : (
              <ul className="yd-profile-comm-list">
                {communication.map((log) => (
                  <li key={log.id} className="yd-profile-comm-item">
                    <div className="yd-profile-comm-head">
                      <Chip tone="neutral">
                        {t(`students.profile.contactDialog.channels.${log.channel}`)}
                      </Chip>
                      <span>
                        {formatDayMonth(
                          new Date(log.occurredAt ?? log.createdAt),
                          locale,
                        )}
                      </span>
                    </div>
                    {log.subject ? (
                      <div className="yd-profile-comm-subject">{log.subject}</div>
                    ) : null}
                    <p className="yd-profile-comm-body">{log.body}</p>
                    {log.actionItems?.length ? (
                      <ul className="yd-profile-bullets">
                        {log.actionItems.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="yd-profile-col">
          {classId ? (
            <Card as="section" aria-labelledby="st-profile-support">
              <CardHead
                titleId="st-profile-support"
                title={t('students.profile.supportTitle')}
                actions={
                  <LinkButton
                    href={routes.classSupport(classId)}
                    tone="text"
                    size="sm"
                  >
                    {t('students.profile.openSupport')}
                  </LinkButton>
                }
              />

              {suggestFailed ? (
                <Note
                  tone="assistant"
                  className="yd-class-frame-note"
                  action={
                    <Button size="sm" tone="quiet" onClick={onRetrySuggest}>
                      {t('common.retry')}
                    </Button>
                  }
                >
                  {t('students.profile.suggestFailedNote')}
                </Note>
              ) : null}

              {interventionsLoading ? (
                <LoadingRows rows={2} label={t('common.loading')} />
              ) : studentInterventions.length === 0 ? (
                <p className="yd-hint">{t('students.profile.supportEmpty')}</p>
              ) : (
                <ul className="yd-profile-support-list">
                  {studentInterventions.map((plan) => (
                    <li key={plan.id}>
                      <Link
                        href={routes.classSupport(classId, { plan: plan.id })}
                        className="yd-profile-support-row"
                        data-suggested={plan.status === 'SUGGESTED' ? '' : undefined}
                      >
                        <div className="yd-profile-support-main">
                          <div className="yd-profile-support-text">
                            <span className="yd-profile-support-title">
                              {plan.title}
                            </span>
                            <span className="yd-profile-support-meta">
                              {t(`support.types.${plan.type}`)}
                            </span>
                          </div>
                        </div>
                        <Chip tone={SUPPORT_TONE[plan.status]}>
                          {t(`support.status.${plan.status}`)}
                        </Chip>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          <Card as="section" aria-labelledby="st-profile-goals">
            <CardHead
              titleId="st-profile-goals"
              title={t('students.profile.goalsTitle')}
              actions={
                classId ? (
                  <Button
                    tone="quiet"
                    size="sm"
                    icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
                    onClick={() => onGoalOpenChange(true)}
                  >
                    {t('students.profile.addGoal')}
                  </Button>
                ) : null
              }
            />

            {goalsLoading ? (
              <LoadingRows rows={2} label={t('common.loading')} />
            ) : goals.length === 0 ? (
              <p className="yd-hint">{t('students.profile.goalsEmpty')}</p>
            ) : (
              <ul className="yd-profile-goals-list">
                {goals.map((goal) => (
                  <li key={goal.id} className="yd-profile-goal-item">
                    <div className="yd-profile-goal-top">
                      <span className="yd-profile-goal-title">{goal.title}</span>
                      <div className="yd-profile-goal-end">
                        <Chip
                          tone={
                            goal.status === 'ACHIEVED'
                              ? 'green'
                              : goal.status === 'ACTIVE'
                                ? 'sky'
                                : 'neutral'
                          }
                        >
                          {t(`students.drawer.goalStatus.${goal.status}`)}
                        </Chip>
                        <Menu
                          trigger={
                            <IconButton
                              tone="ghost"
                              size="sm"
                              label={t('students.profile.goalActions', {
                                title: goal.title,
                              })}
                              icon={
                                <MoreHorizontal
                                  size={16}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              }
                            />
                          }
                        >
                          {goal.status !== 'ACHIEVED' ? (
                            <MenuItem
                              icon={
                                <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                              }
                              onSelect={() => onUpdateGoalStatus(goal.id, 'ACHIEVED')}
                            >
                              {t('students.profile.goalMarkAchieved')}
                            </MenuItem>
                          ) : null}
                          {goal.status !== 'ACTIVE' ? (
                            <MenuItem
                              icon={
                                <Play size={15} strokeWidth={1.75} aria-hidden="true" />
                              }
                              onSelect={() => onUpdateGoalStatus(goal.id, 'ACTIVE')}
                            >
                              {t('students.profile.goalMarkActive')}
                            </MenuItem>
                          ) : null}
                          {goal.status !== 'ABANDONED' ? (
                            <MenuItem
                              icon={
                                <Pause size={15} strokeWidth={1.75} aria-hidden="true" />
                              }
                              onSelect={() => onUpdateGoalStatus(goal.id, 'ABANDONED')}
                            >
                              {t('students.profile.goalMarkPaused')}
                            </MenuItem>
                          ) : null}
                        </Menu>
                      </div>
                    </div>

                    <Progress value={goal.progressPercentage} label={goal.title} />

                    <div className="yd-profile-goal-meta">
                      <span>
                        {t('students.profile.goalProgress', {
                          pct: goal.progressPercentage,
                        })}
                      </span>
                      {goal.dueAt ? (
                        <span>
                          {t('students.profile.goalDue', {
                            date: formatDayMonth(new Date(goal.dueAt), locale),
                          })}
                        </span>
                      ) : null}
                      {goal.description ? <span>{goal.description}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card as="section" aria-labelledby="st-profile-notes">
            <CardHead
              titleId="st-profile-notes"
              title={t('students.profile.notesTitle')}
              sub={
                <span className="yd-profile-sub">
                  <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t('students.profile.notesPrivate')}</span>
                </span>
              }
            />

            {notesLoading ? (
              <LoadingRows rows={2} label={t('common.loading')} />
            ) : notes.length === 0 ? (
              <p className="yd-hint">{t('students.profile.notesEmpty')}</p>
            ) : (
              <ul className="yd-profile-notes-list">
                {notes.map((note) => (
                  <li key={note.id} className="yd-profile-note-item">
                    <div className="yd-profile-note-head">
                      <span className="yd-profile-note-meta">
                        {t(`students.profile.noteCategories.${note.category}`)} ·{' '}
                        {when(note.createdAt)}
                      </span>
                      <IconButton
                        tone="ghost"
                        size="sm"
                        label={t('students.profile.deleteNote')}
                        icon={<Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />}
                        onClick={() => onDeleteNote(note.id)}
                      />
                    </div>
                    <p className="yd-profile-note-body">{note.body}</p>
                  </li>
                ))}
              </ul>
            )}

            {classId ? (
              <form className="yd-profile-note-form" onSubmit={handleNoteSubmit}>
                <Segmented
                  label={t('students.profile.noteCategory')}
                  value={noteCategory}
                  onChange={setNoteCategory}
                  fill
                  options={studentNoteCategories.map((value) => ({
                    value,
                    label: t(`students.profile.noteCategories.${value}`),
                  }))}
                />
                <Textarea
                  rows={3}
                  value={noteBody}
                  onChange={(event) => setNoteBody(event.target.value)}
                  placeholder={t('students.profile.notePlaceholder')}
                  aria-label={t('students.profile.notePlaceholder')}
                  maxLength={500}
                />
                <div className="yd-profile-note-foot">
                  <span className="yd-profile-note-meta">{noteBody.length}/500</span>
                  <Button
                    type="submit"
                    tone="primary"
                    size="sm"
                    loading={addingNote}
                    disabled={!noteBody.trim() || addingNote}
                  >
                    {t('students.profile.noteSave')}
                  </Button>
                </div>
              </form>
            ) : null}
          </Card>
        </div>
      </div>

      <LogContactDialog
        open={contactOpen}
        onOpenChange={onContactOpenChange}
        saving={savingContact}
        onSubmit={onLogContact}
      />

      <GoalDialog
        open={goalOpen}
        onOpenChange={onGoalOpenChange}
        saving={savingGoal}
        onSubmit={onCreateGoal}
      />
    </div>
  )
}
