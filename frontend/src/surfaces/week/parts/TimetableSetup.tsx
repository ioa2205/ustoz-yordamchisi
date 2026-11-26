'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { CalendarSeriesCreateInput } from '@app/types'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { Button, Dialog, Field, Input, Note, Select } from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'
import { expandWeekly } from '../series'
import { defaultSchoolYearEnd, parseLocalDate } from '../week-model'

export interface TimetableSetupProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultFromDate: string
  classrooms: readonly DashboardClassroom[]
  busy?: boolean | undefined
  onSubmit: (payload: CalendarSeriesCreateInput) => void
}

const WEEKDAY_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const

function defaultTitleForClass(classroom: DashboardClassroom | undefined): string {
  if (!classroom) return ''
  return classroom.subject ? `${classroom.name} · ${classroom.subject}` : classroom.name
}

export function TimetableSetup({
  open,
  onOpenChange,
  defaultFromDate,
  classrooms,
  busy,
  onSubmit,
}: TimetableSetupProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const [classroomId, setClassroomId] = useState('')
  const [title, setTitle] = useState('')
  const [titleEdited, setTitleEdited] = useState(false)
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5])
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('09:45')
  const [from, setFrom] = useState(defaultFromDate)
  const [until, setUntil] = useState(() => defaultSchoolYearEnd(defaultFromDate))
  const [location, setLocation] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const first = classrooms[0]
    setClassroomId(first?.id ?? '')
    setTitle(defaultTitleForClass(first))
    setTitleEdited(false)
    setWeekdays([1, 3, 5])
    setStart('09:00')
    setEnd('09:45')
    setFrom(defaultFromDate)
    setUntil(defaultSchoolYearEnd(defaultFromDate))
    setLocation('')
    setError(null)
  }, [open, defaultFromDate, classrooms])

  const expanded = useMemo(
    () => expandWeekly({ weekdays, start, end, from, until }),
    [weekdays, start, end, from, until],
  )

  function onSelectClassroom(nextId: string) {
    setClassroomId(nextId)
    if (!titleEdited) {
      const picked = classrooms.find((c) => c.id === nextId)
      setTitle(defaultTitleForClass(picked))
    }
  }

  function toggleWeekday(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort((a, b) => a - b),
    )
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError(t('week.setup.errorTitle'))
      return
    }
    if (weekdays.length === 0) {
      setError(t('week.setup.errorNoWeekdays'))
      return
    }
    if (start >= end) {
      setError(t('week.setup.errorTimes'))
      return
    }
    if (from > until) {
      setError(t('week.setup.errorDates'))
      return
    }
    if (expanded.truncated) {
      setError(t('week.setup.errorOverLimit'))
      return
    }
    if (expanded.occurrences.length === 0) {
      setError(t('week.setup.errorDates'))
      return
    }

    onSubmit({
      title: title.trim(),
      type: 'LESSON',
      ...(classroomId ? { classroomId } : {}),
      ...(location.trim() ? { location: location.trim() } : {}),
      occurrences: expanded.occurrences,
    })
  }

  const firstDate = expanded.occurrences[0]
    ? formatDayMonth(new Date(expanded.occurrences[0].startsAt), locale)
    : null
  const lastDate = expanded.occurrences[expanded.occurrences.length - 1]
    ? formatDayMonth(
        new Date(expanded.occurrences[expanded.occurrences.length - 1]!.startsAt),
        locale,
      )
    : null

  const hasValidRange = !Number.isNaN(parseLocalDate(from).getTime()) && !Number.isNaN(parseLocalDate(until).getTime())

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={t('week.setup.title')}
      description={t('week.setup.sub')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button tone="quiet" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            tone="primary"
            type="submit"
            form="yd-week-setup-form"
            loading={busy}
            disabled={expanded.truncated}
          >
            {t('week.setup.submit')}
          </Button>
        </>
      }
    >
      <form id="yd-week-setup-form" className="yd-week-form" onSubmit={handleSubmit} noValidate>
        {classrooms.length === 0 ? (
          <Note>{t('week.setup.noClassesHint')}</Note>
        ) : null}

        <div className="yd-week-form-row" data-cols="2">
          <Field label={t('week.setup.fieldClass')}>
            <Select
              value={classroomId}
              onChange={(e) => onSelectClassroom(e.target.value)}
            >
              <option value="">{t('week.setup.selectClass')}</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subject ? `${c.name} · ${c.subject}` : c.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t('week.setup.fieldTitle')}>
            <Input
              value={title}
              onChange={(e) => {
                setTitleEdited(true)
                setTitle(e.target.value)
              }}
              placeholder={t('week.setup.titlePlaceholder')}
              maxLength={200}
            />
          </Field>
        </div>

        <fieldset className="yd-field">
          <legend className="yd-label">{t('week.setup.fieldWeekdays')}</legend>
          <div className="yd-weekdays-pick">
            {WEEKDAY_NUMBERS.map((day) => {
              const pressed = weekdays.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  className="yd-weekday-pill"
                  aria-pressed={pressed}
                  onClick={() => toggleWeekday(day)}
                >
                  {t(`week.setup.weekdaysShort.d${day}`)}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="yd-week-form-row" data-cols="2">
          <Field label={t('week.setup.fieldStart')}>
            <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label={t('week.setup.fieldEnd')}>
            <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>

        <div className="yd-week-form-row" data-cols="2">
          <Field label={t('week.setup.fieldFrom')}>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={t('week.setup.fieldUntil')}>
            <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        </div>

        <Field label={t('week.setup.fieldLocation')}>
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('week.setup.locationPlaceholder')}
            maxLength={300}
          />
        </Field>

        {expanded.truncated ? (
          <Note tone="danger">{t('week.setup.errorOverLimit')}</Note>
        ) : hasValidRange ? (
          <div className="yd-setup-preview">
            <span>{t('week.setup.previewCount', { count: expanded.occurrences.length })}</span>
            {firstDate && lastDate ? (
              <small>{t('week.setup.previewRange', { first: firstDate, last: lastDate })}</small>
            ) : null}
          </div>
        ) : null}

        {error && error !== t('week.setup.errorOverLimit') ? (
          <Note tone="danger">{error}</Note>
        ) : null}
      </form>
    </Dialog>
  )
}
