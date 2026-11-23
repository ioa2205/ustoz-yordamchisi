'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import { Button, Dialog, Field, Input, Note } from '@/components/desk'
import { formatTime } from '@/lib/dates'
import { localDateKey, parseLocalDate } from '../week-model'

export interface MoveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: CalendarEventItem | null
  busy?: boolean | undefined
  onSubmit: (event: CalendarEventItem, targetDate: string, startMinutes: number) => void
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function MoveDialog({
  open,
  onOpenChange,
  event,
  busy,
  onSubmit,
}: MoveDialogProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('09:00')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !event) return
    const s = new Date(event.startsAt)
    setDate(localDateKey(s))
    setStartTime(`${pad(s.getHours())}:${pad(s.getMinutes())}`)
    setError(null)
  }, [open, event])

  if (!event) return null

  const durationMin = Math.max(
    5,
    Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000),
  )

  const parsedDate = parseLocalDate(date)
  const [h, m] = startTime.split(':').map(Number)
  const validClock =
    !Number.isNaN(parsedDate.getTime()) &&
    h !== undefined &&
    m !== undefined &&
    Number.isInteger(h) &&
    Number.isInteger(m)
  const previewEnd = validClock
    ? formatTime(
        new Date(
          new Date(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate(),
            h,
            m,
            0,
            0,
          ).getTime() +
            durationMin * 60_000,
        ),
        locale,
      )
    : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!event) return
    if (!validClock || h === undefined || m === undefined) {
      setError(t('week.moveDialog.errorInvalid'))
      return
    }
    onSubmit(event, date, h * 60 + m)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={t('week.moveDialog.title')}
      description={t('week.moveDialog.sub', { minutes: durationMin })}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button tone="quiet" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button tone="primary" type="submit" form="yd-week-move-form" loading={busy}>
            {t('week.moveDialog.confirm')}
          </Button>
        </>
      }
    >
      <form id="yd-week-move-form" className="yd-week-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('week.moveDialog.fieldDate')}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field
          label={t('week.moveDialog.fieldStart')}
          hint={previewEnd ? t('week.moveDialog.endsAtLabel', { time: previewEnd }) : undefined}
        >
          <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </Field>
        {error ? <Note tone="danger">{error}</Note> : null}
      </form>
    </Dialog>
  )
}
