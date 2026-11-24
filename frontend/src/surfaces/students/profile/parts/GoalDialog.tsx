'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Button, Dialog, Field, Input, Textarea } from '@/components/desk'

export interface GoalFormPayload {
  title: string
  description: string | null
  dueAt: string | null
  progressPercentage: number
}

export function GoalDialog({
  open,
  onOpenChange,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  saving: boolean
  onSubmit: (payload: GoalFormPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [progress, setProgress] = useState('0')
  const [titleError, setTitleError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setDescription('')
    setDueAt('')
    setProgress('0')
    setTitleError(undefined)
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setTitleError(t('students.profile.goalDialog.titleRequired'))
      return
    }
    const parsed = Number(progress)
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(100, Math.round(parsed)))
      : 0
    await onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      dueAt: dueAt ? new Date(`${dueAt}T00:00:00.000Z`).toISOString() : null,
      progressPercentage: clamped,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={t('students.profile.goalDialog.createTitle')}
      closeLabel={t('common.close')}
    >
      <form className="yd-profile-dialog-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('students.profile.goalDialog.title')} error={titleError}>
          <Input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (titleError) setTitleError(undefined)
            }}
            placeholder={t('students.profile.goalDialog.titlePlaceholder')}
            maxLength={200}
            autoFocus
          />
        </Field>

        <Field
          label={t('students.profile.goalDialog.description')}
          optional={t('students.profile.optional')}
        >
          <Textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={4000}
          />
        </Field>

        <div className="yd-profile-form-grid">
          <Field
            label={t('students.profile.goalDialog.dueAt')}
            optional={t('students.profile.optional')}
          >
            <Input
              type="date"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </Field>
          <Field label={t('students.profile.goalDialog.progress')}>
            <Input
              type="number"
              min={0}
              max={100}
              inputMode="numeric"
              value={progress}
              onChange={(event) => setProgress(event.target.value)}
            />
          </Field>
        </div>

        <div className="yd-profile-dialog-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('students.profile.goalDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
