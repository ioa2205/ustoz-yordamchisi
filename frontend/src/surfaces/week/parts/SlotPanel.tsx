'use client'

import { useEffect, useState } from 'react'
import {
  CalendarClock,
  ClipboardCheck,
  Edit3,
  Link2,
  Link2Off,
  Radio,
  Trash2,
} from 'lucide-react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { Button, Chip, LinkButton, Note, SearchBox, Sheet } from '@/components/desk'
import { formatLongDate, formatTime } from '@/lib/dates'
import { routes } from '@/lib/routes'
import type { LinkableLesson } from '../fixtures'
import { describeEventLines, localDateKey, prepState } from '../week-model'

export interface SlotPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: CalendarEventItem | null
  isPhone: boolean
  classrooms: ReadonlyMap<string, DashboardClassroom>
  linkableLessons: LinkableLesson[]
  lessonsLoading: boolean
  showingAllLessons: boolean
  onLinkPickerOpenChange: (open: boolean, showAll: boolean, search: string) => void
  onLinkLesson: (event: CalendarEventItem, lessonPlanId: string) => void
  onUnlinkLesson: (event: CalendarEventItem) => void
  onEdit: (event: CalendarEventItem) => void
  onMove: (event: CalendarEventItem) => void
  onDelete: (event: CalendarEventItem, scope: 'one' | 'following') => void
  busy?: boolean | undefined
}

export function SlotPanel({
  open,
  onOpenChange,
  event,
  isPhone,
  classrooms,
  linkableLessons,
  lessonsLoading,
  showingAllLessons,
  onLinkPickerOpenChange,
  onLinkLesson,
  onUnlinkLesson,
  onEdit,
  onMove,
  onDelete,
  busy,
}: SlotPanelProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [confirmSeriesDelete, setConfirmSeriesDelete] = useState(false)

  useEffect(() => {
    setPickerOpen(false)
    setPickerQuery('')
    setShowAll(false)
    setConfirmSeriesDelete(false)
  }, [event?.id, open])

  useEffect(() => {
    onLinkPickerOpenChange(open && pickerOpen, showAll, pickerQuery)
  }, [open, pickerOpen, showAll, pickerQuery, onLinkPickerOpenChange])

  if (!event) {
    return (
      <Sheet
        open={false}
        onOpenChange={onOpenChange}
        title=""
        closeLabel={t('common.close')}
      />
    )
  }

  const lines = describeEventLines(event, classrooms)
  const prep = prepState(event)
  const isLesson = event.type === 'LESSON'
  const isGoogle = event.type === 'GOOGLE'
  const start = new Date(event.startsAt)
  const end = new Date(event.endsAt)
  const dateKey = localDateKey(start)
  const dateLabel = formatLongDate(start, locale)
  const timeLabel = event.allDay
    ? t('week.panel.allDay')
    : `${formatTime(start, locale)} – ${formatTime(end, locale)}`
  const subtitleParts = [lines.subject, lines.topic, event.location].filter(
    (item): item is string => Boolean(item && item.trim().length > 0),
  )

  const filteredLessons = linkableLessons.filter((lesson) => {
    if (!pickerQuery.trim()) return true
    const q = pickerQuery.trim().toLowerCase()
    return (
      lesson.title.toLowerCase().includes(q) ||
      (lesson.subject ?? '').toLowerCase().includes(q)
    )
  })

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      side={isPhone ? 'bottom' : 'right'}
      title={lines.primary}
      description={subtitleParts.length > 0 ? subtitleParts.join(' · ') : t(`week.types.${event.type}`)}
      closeLabel={t('common.close')}
    >
      <div className="yd-slot-panel-body">
        <div className="yd-slot-summary">
          <div className="yd-slot-summary-time">
            {dateLabel} · {timeLabel}
          </div>
          {event.seriesId ? (
            <div className="yd-slot-summary-meta">{t('week.panel.seriesNote')}</div>
          ) : null}
          {event.description ? (
            <div className="yd-slot-summary-meta">{event.description}</div>
          ) : null}
        </div>

        {isGoogle ? <Note>{t('week.google.readOnly')}</Note> : null}

        {isLesson ? (
          <div className="yd-slot-section">
            <h3 className="yd-slot-section-label">{t('week.panel.linkedLabel')}</h3>

            {event.lessonPlan ? (
              <>
                <div>
                  <Chip tone={prep === 'draft' ? 'amber' : 'green'} dot>
                    {prep === 'draft' ? t('week.prep.draft') : t('week.prep.ready')}
                  </Chip>
                </div>
                <div className="yd-slot-summary-time">{event.lessonPlan.title}</div>
                <div className="yd-slot-btn-row">
                  <LinkButton
                    href={routes.doc('lesson', event.lessonPlan.id)}
                    tone="primary"
                    size="sm"
                  >
                    {prep === 'draft' ? t('week.panel.review') : t('week.panel.openPlan')}
                  </LinkButton>
                  <Button
                    tone="quiet"
                    size="sm"
                    icon={<Link2Off size={15} strokeWidth={1.75} aria-hidden="true" />}
                    disabled={busy}
                    onClick={() => onUnlinkLesson(event)}
                  >
                    {t('week.panel.unlink')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="yd-slot-summary-meta">{t('week.panel.unpreparedHint')}</div>
                <div className="yd-slot-btn-row">
                  <LinkButton
                    href={routes.create({
                      kind: 'lesson',
                      ...(event.classroomId ? { classroomId: event.classroomId } : {}),
                      ...(lines.topic ? { topic: lines.topic } : {}),
                      ...(lines.subject ? { subject: lines.subject } : {}),
                      event: event.id,
                    })}
                    tone="assist"
                    size="sm"
                  >
                    {t('week.panel.prepare')}
                  </LinkButton>
                  <Button
                    tone="quiet"
                    size="sm"
                    icon={<Link2 size={15} strokeWidth={1.75} aria-hidden="true" />}
                    onClick={() => setPickerOpen((prev) => !prev)}
                  >
                    {t('week.panel.linkExisting')}
                  </Button>
                </div>

                {pickerOpen ? (
                  <div className="yd-link-picker">
                    <SearchBox
                      value={pickerQuery}
                      onChange={setPickerQuery}
                      placeholder={t('week.panel.linkPlaceholder')}
                      clearLabel={t('kit.clearSearch')}
                    />
                    {lessonsLoading ? (
                      <div className="yd-slot-summary-meta">{t('common.loading')}</div>
                    ) : filteredLessons.length === 0 ? (
                      <div className="yd-slot-summary-meta">
                        {t('week.panel.linkEmpty')}
                        {event.classroomId && !showingAllLessons ? (
                          <>
                            {' '}
                            <Button
                              tone="text"
                              size="sm"
                              onClick={() => setShowAll(true)}
                            >
                              {t('week.panel.linkAllHint')}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    ) : (
                      <div className="yd-link-picker-list">
                        {filteredLessons.map((lesson) => (
                          <button
                            key={lesson.id}
                            type="button"
                            className="yd-link-picker-item"
                            disabled={busy}
                            onClick={() => {
                              onLinkLesson(event, lesson.id)
                              setPickerOpen(false)
                            }}
                          >
                            <strong>{lesson.title}</strong>
                            {lesson.subject || lesson.gradeLevel ? (
                              <small>
                                {[lesson.subject, lesson.gradeLevel].filter(Boolean).join(' · ')}
                              </small>
                            ) : null}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {event.classroomId ? (
          <div className="yd-slot-section">
            <div className="yd-slot-btn-row">
              <LinkButton
                href={routes.classJournal(event.classroomId, {
                  view: 'attendance',
                  date: dateKey,
                })}
                tone="quiet"
                size="sm"
                icon={<ClipboardCheck size={15} strokeWidth={1.75} aria-hidden="true" />}
              >
                {t('week.panel.takeAttendance')}
              </LinkButton>
              <LinkButton
                href={routes.live({
                  event: event.id,
                  ...(event.lessonPlan ? { lesson: event.lessonPlan.id } : {}),
                  classroomId: event.classroomId,
                })}
                tone="quiet"
                size="sm"
                icon={<Radio size={15} strokeWidth={1.75} aria-hidden="true" />}
              >
                {t('week.panel.startLive')}
              </LinkButton>
            </div>
          </div>
        ) : null}

        {!isGoogle ? (
          <div className="yd-slot-section">
            <div className="yd-slot-btn-row">
              <Button
                tone="quiet"
                size="sm"
                icon={<Edit3 size={15} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => onEdit(event)}
              >
                {t('week.panel.edit')}
              </Button>
              <Button
                tone="quiet"
                size="sm"
                icon={<CalendarClock size={15} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => onMove(event)}
              >
                {t('week.panel.moveTo')}
              </Button>
              <Button
                tone="danger"
                size="sm"
                icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
                disabled={busy}
                onClick={() => {
                  if (event.seriesId) {
                    setConfirmSeriesDelete((prev) => !prev)
                  } else {
                    onDelete(event, 'one')
                  }
                }}
              >
                {t('week.panel.delete')}
              </Button>
            </div>

            {confirmSeriesDelete && event.seriesId ? (
              <div className="yd-slot-delete-confirm">
                <span>{t('week.panel.deleteSeriesPrompt')}</span>
                <div className="yd-slot-btn-row">
                  <Button
                    tone="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() => onDelete(event, 'one')}
                  >
                    {t('week.panel.deleteOne')}
                  </Button>
                  <Button
                    tone="danger-solid"
                    size="sm"
                    disabled={busy}
                    onClick={() => onDelete(event, 'following')}
                  >
                    {t('week.panel.deleteFollowing')}
                  </Button>
                  <Button
                    tone="quiet"
                    size="sm"
                    onClick={() => setConfirmSeriesDelete(false)}
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Sheet>
  )
}
