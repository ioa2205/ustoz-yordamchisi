'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { CalendarEventItem, UserCalendarEventType } from '@app/zod-schemas/calendar'
import { useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { Button, Dialog, Field, Input, Note, Select, Switch, Textarea } from '@/components/desk'
import { localDateKey, parseLocalDate } from '../week-model'

const USER_TYPES: UserCalendarEventType[] = ['LESSON', 'MEETING', 'PERSONAL', 'OTHER']

export interface EventFormSubmit {
  title: string
  type: UserCalendarEventType
  classroomId: string | null
  allDay: boolean
  startsAt: string
  endsAt: string
  location: string | null
  description: string | null
}

export interface EventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: CalendarEventItem | null
  defaultDate: string
  defaultHour: number
  classrooms: readonly DashboardClassroom[]
  busy?: boolean | undefined
  onSubmit: (payload: EventFormSubmit, existingEvent: CalendarEventItem | null) => void
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function clockValue(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EventDialog({
  open,
  onOpenChange,
  event,
  defaultDate,
  defaultHour,
  classrooms,
  busy,
  onSubmit,
}: EventDialogProps) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [type, setType] = useState<UserCalendarEventType>('LESSON')
  const [classroomId, setClassroomId] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [date, setDate] = useState(defaultDate)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('09:45')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (event) {
      const s = new Date(event.startsAt)
      const e = new Date(event.endsAt)
      const nextType = USER_TYPES.includes(event.type as UserCalendarEventType)
        ? (event.type as UserCalendarEventType)
        : 'OTHER'
      setTitle(event.title)
      setType(nextType)
      setClassroomId(event.classroomId ?? '')
      setAllDay(event.allDay)
      setDate(localDateKey(s))
      setStartTime(clockValue(s))
      setEndTime(clockValue(e))
      setLocation(event.location ?? '')
      setDescription(event.description ?? '')
    } else {
      const safeHour = Math.max(0, Math.min(22, defaultHour))
      const startDate = parseLocalDate(defaultDate)
      const base = Number.isNaN(startDate.getTime()) ? new Date() : startDate
      base.setHours(safeHour, 0, 0, 0)
      const end = new Date(base.getTime() + 45 * 60_000)
      setTitle('')
      setType('LESSON')
      setClassroomId(classrooms[0]?.id ?? '')
      setAllDay(false)
      setDate(localDateKey(base))
      setStartTime(clockValue(base))
      setEndTime(clockValue(end))
      setLocation('')
      setDescription('')
    }
  }, [open, event, defaultDate, defaultHour, classrooms])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError(t('week.eventDialog.errorTitle'))
      return
    }
    const dayDate = parseLocalDate(date)
    if (Number.isNaN(dayDate.getTime())) {
      setError(t('week.eventDialog.errorTimes'))
      return
    }

    let startsAt: Date
    let endsAt: Date
    if (allDay) {
      startsAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 0, 0, 0, 0)
      endsAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate() + 1, 0, 0, 0, 0)
    } else {
      const [sh, sm] = startTime.split(':').map(Number)
      const [eh, em] = endTime.split(':').map(Number)
      if (
        sh === undefined ||
        sm === undefined ||
        eh === undefined ||
        em === undefined ||
        [sh, sm, eh, em].some((n) => !Number.isInteger(n))
      ) {
        setError(t('week.eventDialog.errorTimes'))
        return
      }
      startsAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), sh, sm, 0, 0)
      endsAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), eh, em, 0, 0)
      if (endsAt.getTime() < startsAt.getTime()) {
        setError(t('week.eventDialog.errorEndBeforeStart'))
        return
      }
    }

    onSubmit(
      {
        title: title.trim(),
        type,
        classroomId: type === 'LESSON' && classroomId ? classroomId : null,
        allDay,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        location: location.trim() || null,
        description: description.trim() || null,
      },
      event,
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={event ? t('week.eventDialog.editTitle') : t('week.eventDialog.newTitle')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button tone="quiet" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button tone="primary" type="submit" form="yd-week-event-form" loading={busy}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="yd-week-event-form" className="yd-week-form" onSubmit={handleSubmit} noValidate>
        <Field
          label={t('week.eventDialog.fieldTitle')}
          error={error === t('week.eventDialog.errorTitle') ? error : undefined}
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('week.eventDialog.titlePlaceholder')}
            maxLength={200}
          />
        </Field>

        <div className="yd-week-form-row" data-cols="2">
          <Field label={t('week.eventDialog.fieldType')}>
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as UserCalendarEventType)}
            >
              {USER_TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(`week.types.${value}`)}
                </option>
              ))}
            </Select>
          </Field>

          {type === 'LESSON' ? (
            <Field label={t('week.eventDialog.fieldClass')}>
              <Select
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
              >
                <option value="">{t('week.eventDialog.noClass')}</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subject ? `${c.name} · ${c.subject}` : c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <div className="yd-week-switch-row">
              <label htmlFor="yd-event-allday-top">{t('week.eventDialog.allDay')}</label>
              <Switch id="yd-event-allday-top" checked={allDay} onCheckedChange={setAllDay} />
            </div>
          )}
        </div>

        {type === 'LESSON' ? (
          <div className="yd-week-switch-row">
            <label htmlFor="yd-event-allday">{t('week.eventDialog.allDay')}</label>
            <Switch id="yd-event-allday" checked={allDay} onCheckedChange={setAllDay} />
          </div>
        ) : null}

        <div className="yd-week-form-row" data-cols={allDay ? undefined : '2'}>
          <Field label={t('week.eventDialog.fieldDate')}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {!allDay ? (
            <div className="yd-week-form-row" data-cols="2">
              <Field label={t('week.eventDialog.fieldStart')}>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <Field label={t('week.eventDialog.fieldEnd')}>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </Field>
            </div>
          ) : null}
        </div>

        <Field label={t('week.eventDialog.fieldLocation')}>
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('week.eventDialog.locationPlaceholder')}
            maxLength={300}
          />
        </Field>

        <Field label={t('week.eventDialog.fieldNotes')}>
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
          />
        </Field>

        {error && error !== t('week.eventDialog.errorTitle') ? (
          <Note tone="danger">{error}</Note>
        ) : null}
      </form>
    </Dialog>
  )
}
