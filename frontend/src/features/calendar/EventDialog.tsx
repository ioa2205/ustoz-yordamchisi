'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Trash2 } from 'lucide-react'
import type { CalendarEventItem, UserCalendarEventType } from '@app/types'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@app/ui'
import {
  addDays,
  addMinutes,
  startOfDay,
  toLocalInputValue,
} from './date-utils'
import {
  useCreateCalendarEvent,
  useDeleteCalendarEvent,
  useUpdateCalendarEvent,
} from './hooks'

const TYPES: UserCalendarEventType[] = ['LESSON', 'MEETING', 'PERSONAL', 'OTHER']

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
      setEnd(toLocalInputValue(addMinutes(base, 60)))
      setLocation('')
      setDescription('')
    }
  }, [open, event, defaultStart])

  const busy = create.isPending || update.isPending || remove.isPending

  const submit = () => {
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{event ? t('editEvent') : t('newEvent')}</DialogTitle>
          {readOnly ? <DialogDescription>{t('googleReadOnly')}</DialogDescription> : null}
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="event-title">{t('fieldTitle')}</Label>
            <Input id="event-title" value={title} disabled={readOnly} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t('fieldType')}</Label>
              <Select value={type} disabled={readOnly} onValueChange={(v) => setType(v as UserCalendarEventType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((tp) => (
                    <SelectItem key={tp} value={tp}>
                      {t(`type.${tp}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm">
              <Checkbox checked={allDay} disabled={readOnly} onCheckedChange={(v) => setAllDay(v === true)} />
              {t('allDay')}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="event-start">{t('fieldStart')}</Label>
              <Input id="event-start" type="datetime-local" value={start} disabled={readOnly} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-end">{t('fieldEnd')}</Label>
              <Input id="event-end" type="datetime-local" value={end} disabled={readOnly} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-location">{t('fieldLocation')}</Label>
            <Input id="event-location" value={location} disabled={readOnly} onChange={(e) => setLocation(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-description">{t('fieldDescription')}</Label>
            <Textarea id="event-description" rows={3} value={description} disabled={readOnly} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
        </div>

        <DialogFooter className="sm:justify-between">
          {event && !readOnly ? (
            <Button
              variant="ghost"
              className="text-destructive"
              disabled={busy}
              onClick={() => remove.mutate({ id: event.id }, { onSuccess: () => onOpenChange(false) })}
            >
              <Trash2 className="mr-1 size-4" />
              {t('delete')}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            {!readOnly ? (
              <Button onClick={submit} disabled={busy}>
                {busy ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
                {t('save')}
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
