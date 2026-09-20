'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type { Assignment, AssignmentType } from '@app/types'
import { Button, Field, Input, Select, UaDialog, UaSwitch } from '@/components/ua'
import { useGradeCategories } from '@/features/grades/hooks'
import { useCreateAssignment, useUpdateAssignment } from './hooks'

/** Create or edit one assignment (also opened from the gradebook). */
export function AssignmentDialog({
  classroomId,
  open,
  onOpenChange,
  assignment,
  onSaved,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  assignment?: Assignment | undefined
  onSaved?: ((a: Assignment) => void) | undefined
}) {
  const t = useTranslations('classroom.assignmentDialog')
  const types = useTranslations('classroom.assignmentType')
  const common = useTranslations('common')
  const create = useCreateAssignment(classroomId)
  const update = useUpdateAssignment(classroomId)
  const categories = useGradeCategories(classroomId)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssignmentType>('HOMEWORK')
  const [maxScore, setMaxScore] = useState('100')
  const [categoryId, setCategoryId] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [errors, setErrors] = useState<{ title?: string | undefined; maxScore?: string | undefined }>({})

  useEffect(() => {
    if (!open) return
    setTitle(assignment?.title ?? '')
    setType((assignment?.type as AssignmentType) ?? 'HOMEWORK')
    setMaxScore(String(assignment?.maxScore ?? 100))
    setCategoryId(assignment?.categoryId ?? '')
    setDueAt(assignment?.dueAt ? assignment.dueAt.slice(0, 10) : '')
    setIsPublished(Boolean(assignment?.isPublished))
    setErrors({})
  }, [open, assignment])

  const busy = create.isPending || update.isPending

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const score = Number(maxScore)
    const found = {
      title: title.trim() ? undefined : t('titleRequired'),
      maxScore: Number.isFinite(score) && score > 0 ? undefined : t('maxScoreInvalid'),
    }
    setErrors(found)
    if (found.title || found.maxScore) return

    const body: Record<string, unknown> = {
      title: title.trim(),
      type,
      maxScore: score,
      isPublished,
      categoryId: categoryId || undefined,
      dueAt: dueAt ? new Date(`${dueAt}T00:00:00.000Z`).toISOString() : undefined,
    }
    try {
      const saved = assignment ? await update.mutateAsync({ id: assignment.id, body }) : await create.mutateAsync(body)
      onOpenChange(false)
      if (saved && onSaved) onSaved(saved)
    } catch {
      /* the global handler says what went wrong */
    }
  }

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      title={assignment ? t('editTitle') : t('createTitle')}
      closeLabel={common('close')}
    >
      <form className="ua-form" onSubmit={onSubmit} noValidate>
        <div className="ua-form-grid" data-cols="2">
          <Field label={t('title')} error={errors.title} className="ua-span-all">
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              placeholder={t('titlePlaceholder')}
              maxLength={200}
              autoFocus
            />
          </Field>
          <Field label={t('type')}>
            <Select value={type} onChange={(e) => setType(e.target.value as AssignmentType)}>
              {assignmentTypes.map((value) => (
                <option key={value} value={value}>
                  {types(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('maxScore')} error={errors.maxScore}>
            <Input
              type="number"
              min={1}
              inputMode="numeric"
              value={maxScore}
              onChange={(e) => {
                setMaxScore(e.target.value)
                setErrors((prev) => ({ ...prev, maxScore: undefined }))
              }}
            />
          </Field>
          <Field label={t('category')} optional={common('optional')}>
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t('none')}</option>
              {(categories.data ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('dueAt')} optional={common('optional')}>
            <Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          </Field>
          <div className="ua-switch-line ua-span-all">
            <label htmlFor="asg-published">{t('published')}</label>
            <UaSwitch id="asg-published" checked={isPublished} onCheckedChange={setIsPublished} />
          </div>
        </div>
        <div className="ua-form-actions">
          <Button onClick={() => onOpenChange(false)} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button tone="primary" type="submit" busy={busy} disabled={busy}>
            {t('save')}
          </Button>
        </div>
      </form>
    </UaDialog>
  )
}
