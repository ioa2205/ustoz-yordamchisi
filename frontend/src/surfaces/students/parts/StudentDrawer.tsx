'use client'

import { useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type {
  Assignment,
  Grade,
  LearningGoal,
  RiskLevel,
  Student,
  StudentNote,
} from '@app/types'
import {
  Avatar,
  Button,
  Chip,
  LinkButton,
  LoadingRows,
  Mark,
  Progress,
  Sheet,
  Textarea,
} from '@/components/desk'
import {
  DEFAULT_THRESHOLDS,
  heatTone,
} from '@/features/grades/gradebook-compute'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'

export interface StudentMarkItem {
  assignment: Assignment
  grade: Grade
}

export interface StudentDrawerData {
  student: Student
  riskLevel: RiskLevel | null
  attendanceSummary: {
    present: number
    late: number
    absent: number
    excused: number
    total: number
    ratePct: number | null
  }
  averagePct: number | null
  marks: StudentMarkItem[]
  notes: StudentNote[]
  goals: LearningGoal[]
  loading: boolean
}

export interface StudentDrawerProps {
  classroomId: string
  open: boolean
  isPhone: boolean
  data: StudentDrawerData | null
  addingNote: boolean
  onAddNote: (body: string) => Promise<void> | void
  onClose: () => void
}

export function StudentDrawer({
  classroomId,
  open,
  isPhone,
  data,
  addingNote,
  onAddNote,
  onClose,
}: StudentDrawerProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const [noteBody, setNoteBody] = useState('')

  if (!data) {
    return (
      <Sheet
        open={false}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title=""
        closeLabel={t('common.close')}
      />
    )
  }

  const { student, riskLevel, attendanceSummary, averagePct, marks, notes, goals, loading } =
    data
  const parent =
    student.parentEmail ?? student.parentPhoneE164 ?? student.parentPhone ?? null
  const contactParts = [
    student.email,
    parent ? t('students.parentShort', { contact: parent }) : null,
  ].filter(Boolean)

  async function submitNote(event: FormEvent) {
    event.preventDefault()
    const trimmed = noteBody.trim()
    if (!trimmed) return
    await onAddNote(trimmed)
    setNoteBody('')
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      side={isPhone ? 'bottom' : 'right'}
      title={student.fullName}
      description={contactParts.length > 0 ? contactParts.join(' · ') : t('students.noContact')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button tone="quiet" onClick={onClose}>
            {t('common.close')}
          </Button>
          <LinkButton
            tone="primary"
            href={routes.student(student.id, { classroomId })}
          >
            {t('students.drawer.openProfile')}
          </LinkButton>
        </>
      }
    >
      <div className="yd-student-drawer-body">
        <div className="yd-student-drawer-top">
          <Avatar
            name={student.fullName}
            src={student.avatarUrl ?? student.avatar}
            size="lg"
          />
          {riskLevel === 'HIGH' || riskLevel === 'CRITICAL' ? (
            <Chip tone="amber" dot>
              {t(`students.risk.${riskLevel}`)}
            </Chip>
          ) : riskLevel === 'MEDIUM' ? (
            <Chip tone="neutral">{t(`students.risk.${riskLevel}`)}</Chip>
          ) : null}
        </div>

        {loading ? (
          <LoadingRows rows={3} label={t('students.drawer.loading')} />
        ) : (
          <>
            <section className="yd-student-drawer-section">
              <div className="yd-student-drawer-head">
                <h3>{t('students.drawer.attendanceTitle')}</h3>
                {attendanceSummary.ratePct !== null ? (
                  <span className="yd-student-drawer-stat">
                    {t('students.drawer.attendanceRate', {
                      rate: attendanceSummary.ratePct,
                    })}
                  </span>
                ) : null}
              </div>

              {attendanceSummary.total === 0 ? (
                <p className="yd-hint">{t('students.drawer.attendanceEmpty')}</p>
              ) : (
                <div className="yd-student-att-pills">
                  <Chip tone="green">
                    {t('students.drawer.attendancePresent', {
                      count: attendanceSummary.present,
                    })}
                  </Chip>
                  <Chip tone="neutral">
                    {t('students.drawer.attendanceLate', {
                      count: attendanceSummary.late,
                    })}
                  </Chip>
                  <Chip tone="red">
                    {t('students.drawer.attendanceAbsent', {
                      count: attendanceSummary.absent,
                    })}
                  </Chip>
                  <Chip tone="sky">
                    {t('students.drawer.attendanceExcused', {
                      count: attendanceSummary.excused,
                    })}
                  </Chip>
                </div>
              )}
            </section>

            <section className="yd-student-drawer-section">
              <div className="yd-student-drawer-head">
                <h3>{t('students.drawer.marksTitle')}</h3>
                {averagePct !== null ? (
                  <span className="yd-student-drawer-stat">
                    {t('students.drawer.marksAverage', { avg: averagePct })}
                  </span>
                ) : null}
              </div>

              {marks.length === 0 ? (
                <p className="yd-hint">{t('students.drawer.marksEmpty')}</p>
              ) : (
                <ul className="yd-student-marks-list">
                  {marks.slice(0, 6).map(({ assignment, grade }) => (
                    <li key={assignment.id} className="yd-student-mark-row">
                      <span className="yd-student-mark-title">{assignment.title}</span>
                      <Mark
                        score={grade.score}
                        maxScore={assignment.maxScore}
                        tone={heatTone(
                          grade.score,
                          assignment.maxScore,
                          DEFAULT_THRESHOLDS,
                        )}
                        showMax
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="yd-student-drawer-section">
              <div className="yd-student-drawer-head">
                <h3>{t('students.drawer.notesTitle')}</h3>
              </div>

              {notes.length === 0 ? (
                <p className="yd-hint">{t('students.drawer.notesEmpty')}</p>
              ) : (
                <ul className="yd-student-notes-list">
                  {notes.slice(0, 4).map((note) => (
                    <li key={note.id} className="yd-student-note-item">
                      <span className="yd-student-note-meta">
                        {formatDayMonth(new Date(note.createdAt), locale)}
                      </span>
                      <p className="yd-student-note-body">{note.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              <form className="yd-student-note-form" onSubmit={submitNote}>
                <Textarea
                  rows={2}
                  value={noteBody}
                  onChange={(event) => setNoteBody(event.target.value)}
                  placeholder={t('students.drawer.notesPlaceholder')}
                  aria-label={t('students.drawer.notesPlaceholder')}
                  maxLength={500}
                />
                <div className="yd-student-note-form-foot">
                  <Button
                    type="submit"
                    size="sm"
                    tone="quiet"
                    loading={addingNote}
                    disabled={!noteBody.trim() || addingNote}
                  >
                    {t('students.drawer.notesAdd')}
                  </Button>
                </div>
              </form>
            </section>

            <section className="yd-student-drawer-section">
              <div className="yd-student-drawer-head">
                <h3>{t('students.drawer.goalsTitle')}</h3>
              </div>

              {goals.length === 0 ? (
                <p className="yd-hint">{t('students.drawer.goalsEmpty')}</p>
              ) : (
                <ul className="yd-student-goals-list">
                  {goals.slice(0, 4).map((goal) => (
                    <li key={goal.id} className="yd-student-goal-item">
                      <div className="yd-student-goal-top">
                        <span className="yd-student-goal-title">{goal.title}</span>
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
                      </div>
                      <Progress
                        value={goal.progressPercentage}
                        label={goal.title}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Sheet>
  )
}
