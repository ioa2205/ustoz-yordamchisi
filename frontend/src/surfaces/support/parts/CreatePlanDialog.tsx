'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { interventionTypes } from '@app/zod-schemas/academic'
import type { InterventionType, Student } from '@app/types'
import { Button, Dialog, Field, Input, Select, Textarea } from '@/components/desk'

export interface CreatePlanPayload {
  studentId: string
  type: InterventionType
  title: string
  description: string | null
}

export function CreatePlanDialog({
  open,
  onOpenChange,
  students,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  students: Student[]
  saving: boolean
  onSubmit: (payload: CreatePlanPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [studentId, setStudentId] = useState('')
  const [type, setType] = useState<InterventionType>('EXTRA_PRACTICE')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<{
    student?: string | undefined
    title?: string | undefined
  }>({})

  useEffect(() => {
    if (!open) return
    setStudentId('')
    setType('EXTRA_PRACTICE')
    setTitle('')
    setDescription('')
    setErrors({})
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      student: studentId ? undefined : t('support.createDialog.studentRequired'),
      title: title.trim() ? undefined : t('support.createDialog.titleRequired'),
    }
    setErrors(nextErrors)
    if (nextErrors.student || nextErrors.title) return

    await onSubmit({
      studentId,
      type,
      title: title.trim(),
      description: description.trim() || null,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('support.createDialog.title')}
      closeLabel={t('common.close')}
    >
      <form className="yd-support-form" onSubmit={handleSubmit} noValidate>
        <div className="yd-support-form-grid">
          <Field label={t('support.createDialog.student')} error={errors.student}>
            <Select
              value={studentId}
              onChange={(event) => {
                setStudentId(event.target.value)
                setErrors((prev) => ({ ...prev, student: undefined }))
              }}
            >
              <option value="">{t('support.createDialog.studentPick')}</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.fullName}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t('support.createDialog.type')}>
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as InterventionType)}
            >
              {interventionTypes.map((value) => (
                <option key={value} value={value}>
                  {t(`support.types.${value}`)}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('support.createDialog.planTitle')}
            error={errors.title}
            className="yd-support-span-all"
          >
            <Input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              placeholder={t('support.createDialog.planTitlePlaceholder')}
              maxLength={200}
            />
          </Field>

          <Field
            label={t('support.createDialog.description')}
            optional={t('support.states.optional')}
            className="yd-support-span-all"
          >
            <Textarea
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={4000}
            />
          </Field>
        </div>

        <div className="yd-support-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('support.createDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
