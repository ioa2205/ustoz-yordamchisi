'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type { AssignmentType, GradeCategory } from '@app/types'
import { Button, Dialog, Field, Input, Select, Switch } from '@/components/desk'

export interface AddColumnPayload {
  title: string
  type: AssignmentType
  maxScore: number
  isPublished: boolean
  categoryId?: string
  dueAt?: string
}

export function AddColumnDialog({
  open,
  onOpenChange,
  categories,
  busy,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: GradeCategory[]
  busy: boolean
  onSubmit: (payload: AddColumnPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssignmentType>('HOMEWORK')
  const [maxScore, setMaxScore] = useState('100')
  const [categoryId, setCategoryId] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [errors, setErrors] = useState<{
    title?: string | undefined
    maxScore?: string | undefined
  }>({})

  useEffect(() => {
    if (!open) return
    setTitle('')
    setType('HOMEWORK')
    setMaxScore('100')
    setCategoryId('')
    setDueAt('')
    setIsPublished(false)
    setErrors({})
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsedScore = Number(maxScore)
    const validScore =
      Number.isInteger(parsedScore) && parsedScore >= 1 && parsedScore <= 10000

    const nextErrors: { title?: string; maxScore?: string } = {}
    if (!title.trim()) nextErrors.title = t('journal.addColumn.nameRequired')
    if (!validScore) nextErrors.maxScore = t('journal.addColumn.maxScoreInvalid')
    setErrors(nextErrors)
    if (nextErrors.title || nextErrors.maxScore) return

    const payload: AddColumnPayload = {
      title: title.trim(),
      type,
      maxScore: parsedScore,
      isPublished,
      ...(categoryId ? { categoryId } : {}),
      ...(dueAt ? { dueAt: new Date(`${dueAt}T00:00:00.000Z`).toISOString() } : {}),
    }
    await onSubmit(payload)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('journal.addColumn.title')}
      closeLabel={t('kit.close')}
    >
      <form className="yd-j-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="yd-j-form-grid" data-cols="2">
          <Field
            label={t('journal.addColumn.name')}
            error={errors.title}
            className="yd-j-span-all"
          >
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              placeholder={t('journal.addColumn.namePlaceholder')}
              maxLength={200}
              autoFocus
            />
          </Field>

          <Field label={t('journal.addColumn.type')}>
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as AssignmentType)}
            >
              {assignmentTypes.map((value) => (
                <option key={value} value={value}>
                  {t(`journal.addColumn.types.${value}`)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t('journal.addColumn.maxScore')} error={errors.maxScore}>
            <Input
              type="number"
              min={1}
              max={10000}
              inputMode="numeric"
              value={maxScore}
              onChange={(e) => {
                setMaxScore(e.target.value)
                if (errors.maxScore) setErrors((prev) => ({ ...prev, maxScore: undefined }))
              }}
            />
          </Field>

          <Field
            label={t('journal.addColumn.category')}
            optional={t('journal.addColumn.optional')}
          >
            <Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t('journal.addColumn.none')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('journal.addColumn.dueAt')}
            optional={t('journal.addColumn.optional')}
          >
            <Input
              type="date"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
          </Field>

          <div className="yd-j-switch-line yd-j-span-all">
            <label htmlFor="yd-j-published">{t('journal.addColumn.published')}</label>
            <Switch
              id="yd-j-published"
              checked={isPublished}
              onCheckedChange={setIsPublished}
            />
          </div>
        </div>

        <div className="yd-j-form-foot">
          <Button
            type="button"
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={busy}>
            {t('journal.addColumn.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
