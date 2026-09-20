'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Trash2 } from 'lucide-react'
import type { CalendarEventItem, UserCalendarEventType } from '@app/types'
import { Button, Field, Input, Note, Select, Textarea, UaDialog, UaSwitch } from '@/components/ua'
import { addDays, addMinutes, startOfDay, toLocalInputValue } from './date-utils'
import { useCreateCalendarEvent, useDeleteCalendarEvent, useUpdateCalendarEvent } from './hooks'

const TYPES: UserCalendarEventType[] = ['LESSON', 'MEETING', 'PERSONAL', 'OTHER']

/** Add or edit one calendar entry. Google's entries open read-only. */
export function EventDialog({
  open,
  onOpenChange,
  event,
  defaultStart,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: CalendarEventItem | null
  defaultStart: Date | null
}) {
  const t = useTranslations('calendar')
  const create = useCreateCalendarEvent()
  const update = useUpdateCalendarEvent()
  const remove = useDeleteCalendarEvent()

  const readOnly = event?.type === 'GOOGLE'
  const [title, setTitle] = useState('')
  const [type, setType] = useState<UserCalendarEventType>('LESSON')
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (event) {
      setTitle(event.title)
      setType((TYPES.includes(event.type as UserCalendarEventType) ? event.type : 'OTHER') as UserCalendarEventType)
      setAllDay(event.allDay)
      setStart(toLocalInputValue(new Date(event.startsAt)))
      setEnd(toLocalInputValue(new Date(event.endsAt)))
      setLocation(event.location ?? '')
      setDescription(event.description ?? '')
    } else {
      const base = defaultStart ? new Date(defaultStart) : new Date()
      if (!defaultStart) base.setMinutes(0, 0, 0)
      setTitle('')
      setType('LESSON')
      setAllDay(false)
      setStart(toLocalInputValue(base))
      setEnd(toLocalInputValue(addMinutes(base, 45)))
      setLocation('')
      setDescription('')
    }
  }, [open, event, defaultStart])

  const busy = create.isPending || update.isPending || remove.isPending

  function submit(formEvent: FormEvent) {
    formEvent.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError(t('errorTitleRequired'))
      return
    }
    let startsAt = new Date(start)
    let endsAt = new Date(end)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
      setError(t('errorInvalidDates'))
      return
    }
    if (allDay) {
      startsAt = startOfDay(startsAt)
      endsAt = addDays(startOfDay(startsAt), 1)
    }
    if (endsAt.getTime() < startsAt.getTime()) {
      setError(t('errorEndBeforeStart'))
      return
    }
    const body = {
      title: title.trim(),
      type,
      allDay,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      description: description.trim() || null,
      location: location.trim() || null,
    }
    if (event) {
      update.mutate({ id: event.id, patch: body }, { onSuccess: () => onOpenChange(false), onError: (e) => setError(e.message) })
    } else {
      create.mutate(body, { onSuccess: () => onOpenChange(false), onError: (e) => setError(e.message) })
    }
  }

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      title={event ? t('editEvent') : t('newEvent')}
      closeLabel={t('close')}
    >
      <form className="ua-form" onSubmit={submit} noValidate>
        {readOnly ? <Note className="ua-gap-bottom">{t('googleReadOnly')}</Note> : null}
        <div className="ua-form-grid" data-cols="2">
          <Field label={t('fieldTitle')} className="ua-span-all" error={error === t('errorTitleRequired') ? error : undefined}>
            <Input value={title} disabled={readOnly} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </Field>
          <Field label={t('fieldType')}>
            <Select value={type} disabled={readOnly} onChange={(e) => setType(e.target.value as UserCalendarEventType)}>
              {TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(`type.${value}`)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="ua-switch-line ua-switch-line-field">
            <label htmlFor="event-all-day">{t('allDay')}</label>
            <UaSwitch id="event-all-day" checked={allDay} disabled={readOnly} onCheckedChange={setAllDay} />
          </div>
          <Field label={t('fieldStart')}>
            <Input type={allDay ? 'date' : 'datetime-local'} value={allDay ? start.slice(0, 10) : start} disabled={readOnly} onChange={(e) => setStart(allDay ? `${e.target.value}T00:00` : e.target.value)} />
          </Field>
          {allDay ? null : (
            <Field label={t('fieldEnd')}>
              <Input type="datetime-local" value={end} disabled={readOnly} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          )}
          <Field label={t('fieldLocation')} className="ua-span-all">
            <Input value={location} disabled={readOnly} onChange={(e) => setLocation(e.target.value)} maxLength={200} />
          </Field>
          <Field label={t('fieldDescription')} className="ua-span-all">
            <Textarea rows={3} value={description} disabled={readOnly} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
        {error && error !== t('errorTitleRequired') ? (
          <p className="ua-error ua-form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="ua-form-actions ua-event-actions">
          {event && !readOnly ? (
            <Button
              tone="ghost"
              className="ua-event-delete"
              icon={<Trash2 size={17} aria-hidden="true" />}
              disabled={busy}
              onClick={() => remove.mutate({ id: event.id }, { onSuccess: () => onOpenChange(false) })}
            >
              {t('delete')}
            </Button>
          ) : null}
          <Button onClick={() => onOpenChange(false)}>{t('cancel')}</Button>
          {!readOnly ? (
            <Button tone="primary" type="submit" busy={busy} disabled={busy}>
              {t('save')}
            </Button>
          ) : null}
        </div>
      </form>
    </UaDialog>
  )
}
