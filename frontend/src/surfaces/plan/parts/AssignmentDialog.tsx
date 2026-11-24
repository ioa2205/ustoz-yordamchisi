'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type {
  Assignment,
  AssignmentType,
  GradeCategory,
  SyllabusUnit,
} from '@app/types'
import {
  Button,
  Dialog,
  Field,
  Input,
  Note,
  Progress,
  Select,
  Switch,
  Textarea,
} from '@/components/desk'

export interface AssignmentFormPayload {
  title: string
  type: AssignmentType
  maxScore: number
  topicId: string | null
  categoryId: string | null
  dueAt: string | null
  description: string | null
  isPublished: boolean
}

export function AssignmentDialog({
  open,
  onOpenChange,
  assignment,
  defaultTopicId,
  units,
  categories,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  assignment?: Assignment | null | undefined
  defaultTopicId?: string | null | undefined
  units: SyllabusUnit[]
  categories: GradeCategory[]
  saving: boolean
  onSubmit: (payload: AssignmentFormPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssignmentType>('HOMEWORK')
  const [maxScore, setMaxScore] = useState('100')
  const [topicId, setTopicId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [description, setDescription] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [errors, setErrors] = useState<{
    title?: string | undefined
    maxScore?: string | undefined
  }>({})

  useEffect(() => {
    if (!open) return
    setTitle(assignment?.title ?? '')
    setType((assignment?.type as AssignmentType) ?? 'HOMEWORK')
    setMaxScore(String(assignment?.maxScore ?? 100))
    setTopicId(assignment?.topicId ?? defaultTopicId ?? '')
    setCategoryId(assignment?.categoryId ?? '')
    setDueAt(assignment?.dueAt ? assignment.dueAt.slice(0, 10) : '')
    setDescription(assignment?.description ?? '')
    setIsPublished(Boolean(assignment?.isPublished))
    setErrors({})
  }, [open, assignment, defaultTopicId])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const score = Number(maxScore)
    const nextErrors = {
      title: title.trim() ? undefined : t('plan.dialogs.assignmentDialog.titleRequired'),
      maxScore:
        Number.isInteger(score) && score >= 1 && score <= 10000
          ? undefined
          : t('plan.dialogs.assignmentDialog.maxScoreInvalid'),
    }
    setErrors(nextErrors)
    if (nextErrors.title || nextErrors.maxScore) return

    await onSubmit({
      title: title.trim(),
      type,
      maxScore: score,
      topicId: topicId || null,
      categoryId: categoryId || null,
      dueAt: dueAt ? new Date(`${dueAt}T00:00:00.000Z`).toISOString() : null,
      description: description.trim() || null,
      isPublished,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        assignment
          ? t('plan.dialogs.assignmentDialog.editTitle')
          : t('plan.dialogs.assignmentDialog.createTitle')
      }
      closeLabel={t('common.close')}
    >
      <form className="yd-plan-form" onSubmit={handleSubmit} noValidate>
        <div className="yd-plan-form-grid">
          <Field
            label={t('plan.dialogs.assignmentDialog.title')}
            error={errors.title}
            className="yd-plan-span-all"
          >
            <Input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              placeholder={t('plan.dialogs.assignmentDialog.titlePlaceholder')}
              maxLength={200}
              autoFocus
            />
          </Field>

          <Field label={t('plan.dialogs.assignmentDialog.type')}>
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as AssignmentType)}
            >
              {assignmentTypes.map((value) => (
                <option key={value} value={value}>
                  {t(`plan.assignment.types.${value}`)}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('plan.dialogs.assignmentDialog.maxScore')}
            error={errors.maxScore}
          >
            <Input
              type="number"
              min={1}
              max={10000}
              inputMode="numeric"
              value={maxScore}
              onChange={(event) => {
                setMaxScore(event.target.value)
                setErrors((prev) => ({ ...prev, maxScore: undefined }))
              }}
            />
          </Field>

          <Field
            label={t('plan.dialogs.assignmentDialog.topic')}
            optional={t('plan.states.optional')}
          >
            <Select
              value={topicId}
              onChange={(event) => setTopicId(event.target.value)}
            >
              <option value="">{t('plan.dialogs.assignmentDialog.noTopic')}</option>
              {units.map((unit, uIdx) => (
                <optgroup key={unit.id} label={`${uIdx + 1}. ${unit.title}`}>
                  {unit.topics.map((topic, tIdx) => (
                    <option key={topic.id} value={topic.id}>
                      {uIdx + 1}.{tIdx + 1} {topic.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>

          <Field
            label={t('plan.dialogs.assignmentDialog.category')}
            optional={t('plan.states.optional')}
          >
            <Select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="">{t('plan.dialogs.assignmentDialog.none')}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('plan.dialogs.assignmentDialog.dueAt')}
            optional={t('plan.states.optional')}
          >
            <Input
              type="date"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </Field>

          <div className="yd-plan-switch-row">
            <label htmlFor="yd-asg-published">
              {t('plan.dialogs.assignmentDialog.published')}
            </label>
            <Switch
              id="yd-asg-published"
              checked={isPublished}
              onCheckedChange={setIsPublished}
            />
          </div>

          <Field
            label={t('plan.dialogs.assignmentDialog.description')}
            optional={t('plan.states.optional')}
            className="yd-plan-span-all"
          >
            <Textarea
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={4000}
            />
          </Field>
        </div>

        <div className="yd-plan-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('plan.dialogs.assignmentDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export interface GenerateAssignmentPayload {
  topicId: string | null
  type: AssignmentType
  prompt: string | null
}

export function GenerateAssignmentDialog({
  open,
  onOpenChange,
  units,
  working,
  progress,
  failed,
  onRetry,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  units: SyllabusUnit[]
  working: boolean
  progress: number
  failed: boolean
  onRetry: () => void
  onSubmit: (payload: GenerateAssignmentPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [topicId, setTopicId] = useState('')
  const [type, setType] = useState<AssignmentType>('HOMEWORK')
  const [prompt, setPrompt] = useState('')

  useEffect(() => {
    if (!open) return
    setTopicId('')
    setType('HOMEWORK')
    setPrompt('')
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    await onSubmit({
      topicId: topicId || null,
      type,
      prompt: prompt.trim() || null,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={t('plan.dialogs.generateDialog.title')}
      description={t('plan.dialogs.generateDialog.description')}
      closeLabel={t('common.close')}
    >
      <form className="yd-plan-form" onSubmit={handleSubmit} noValidate>
        <Field
          label={t('plan.dialogs.generateDialog.topic')}
          optional={t('plan.states.optional')}
        >
          <Select
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
            disabled={working}
          >
            <option value="">{t('plan.dialogs.generateDialog.noTopic')}</option>
            {units.map((unit, uIdx) => (
              <optgroup key={unit.id} label={`${uIdx + 1}. ${unit.title}`}>
                {unit.topics.map((topic, tIdx) => (
                  <option key={topic.id} value={topic.id}>
                    {uIdx + 1}.{tIdx + 1} {topic.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>

        <Field label={t('plan.dialogs.generateDialog.type')}>
          <Select
            value={type}
            onChange={(event) => setType(event.target.value as AssignmentType)}
            disabled={working}
          >
            {assignmentTypes.map((value) => (
              <option key={value} value={value}>
                {t(`plan.assignment.types.${value}`)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t('plan.dialogs.generateDialog.prompt')}
          optional={t('plan.states.optional')}
        >
          <Textarea
            rows={3}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={t('plan.dialogs.generateDialog.promptPlaceholder')}
            maxLength={4000}
            disabled={working}
          />
        </Field>

        {working ? (
          <div className="yd-plan-form">
            <p className="yd-hint">{t('plan.dialogs.generateDialog.working')}</p>
            <Progress
              value={progress}
              indeterminate={progress <= 0}
              tone="assistant"
              label={t('plan.dialogs.generateDialog.working')}
            />
          </div>
        ) : null}

        {failed ? (
          <Note
            tone="assistant"
            action={
              <Button size="sm" tone="quiet" onClick={onRetry}>
                {t('plan.dialogs.generateDialog.retry')}
              </Button>
            }
          >
            {t('plan.dialogs.generateDialog.failedNote')}
          </Note>
        ) : null}

        <div className="yd-plan-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={working}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            tone="assist"
            loading={working}
            disabled={working}
          >
            {working
              ? t('plan.dialogs.generateDialog.working')
              : t('plan.dialogs.generateDialog.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
