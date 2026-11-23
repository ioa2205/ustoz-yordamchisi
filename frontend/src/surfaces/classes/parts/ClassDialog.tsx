'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { toast } from '@app/ui'
import { Button, Dialog, Field, Input, Select } from '@/components/desk'
import { schoolYearOf } from '@/features/classrooms/class-pulse'
import { useCreateClassroom, useUpdateClassroom } from '@/features/classrooms/hooks'
import { routes } from '@/lib/routes'

const GRADES = Array.from({ length: 11 }, (_, index) => String(index + 1))

interface Values {
  name: string
  subject: string
  gradeLevel: string
  academicYear: string
}

export function ClassDialog({
  open,
  onOpenChange,
  classroom,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  classroom?: Classroom | undefined
}) {
  const t = useTranslations('app')
  const router = useRouter()
  const create = useCreateClassroom()
  const update = useUpdateClassroom()
  const editing = Boolean(classroom)

  const thisYear = schoolYearOf()
  const [values, setValues] = useState<Values>({
    name: '',
    subject: '',
    gradeLevel: '',
    academicYear: thisYear,
  })
  const [errors, setErrors] = useState<{
    name?: string | undefined
    subject?: string | undefined
  }>({})

  useEffect(() => {
    if (!open) return
    setValues({
      name: classroom?.name ?? '',
      subject: classroom?.subject ?? '',
      gradeLevel: classroom?.gradeLevel ?? '',
      academicYear: classroom?.academicYear ?? thisYear,
    })
    setErrors({})
  }, [open, classroom, thisYear])

  const start = Number(thisYear.slice(0, 4))
  const years = [
    `${start}–${start + 1}`,
    `${start + 1}–${start + 2}`,
    `${start - 1}–${start}`,
  ]
  if (values.academicYear && !years.includes(values.academicYear)) {
    years.push(values.academicYear)
  }

  const busy = create.isPending || update.isPending
  const set = (key: keyof Values) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (key === 'name' || key === 'subject') {
      setErrors((current) => ({ ...current, [key]: undefined }))
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const name = values.name.trim()
    const subject = values.subject.trim()
    const nextErrors = {
      name: name ? undefined : t('classes.dialog.nameRequired'),
      subject: subject ? undefined : t('classes.dialog.subjectRequired'),
    }
    setErrors(nextErrors)
    if (nextErrors.name || nextErrors.subject) return

    const body = {
      name,
      subject,
      gradeLevel: values.gradeLevel || null,
      academicYear: values.academicYear || null,
    }
    try {
      if (classroom) {
        await update.mutateAsync({ id: classroom.id, body })
        toast.success(t('classes.dialog.updatedToast'))
        onOpenChange(false)
      } else {
        const created = await create.mutateAsync(body)
        toast.success(t('classes.dialog.createdToast'))
        onOpenChange(false)
        if (created?.id) router.push(routes.class(created.id))
      }
    } catch {
      /* Global API handler displays the error toast */
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t('classes.dialog.editTitle') : t('classes.dialog.createTitle')}
      closeLabel={t('common.close')}
    >
      <form className="yd-class-form" onSubmit={onSubmit} noValidate>
        <div className="yd-class-form-grid">
          <Field label={t('classes.dialog.name')} error={errors.name}>
            <Input
              value={values.name}
              onChange={(event) => set('name')(event.target.value)}
              placeholder={t('classes.dialog.namePlaceholder')}
              maxLength={120}
              autoFocus
            />
          </Field>
          <Field label={t('classes.dialog.subject')} error={errors.subject}>
            <Input
              value={values.subject}
              onChange={(event) => set('subject')(event.target.value)}
              placeholder={t('classes.dialog.subjectPlaceholder')}
              maxLength={120}
            />
          </Field>
          <Field label={t('classes.dialog.gradeLevel')}>
            <Select
              value={values.gradeLevel}
              onChange={(event) => set('gradeLevel')(event.target.value)}
            >
              <option value="">{t('classes.dialog.gradeNone')}</option>
              {GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {t('classes.dialog.gradeOption', { grade })}
                </option>
              ))}
              {values.gradeLevel && !GRADES.includes(values.gradeLevel) ? (
                <option value={values.gradeLevel}>{values.gradeLevel}</option>
              ) : null}
            </Select>
          </Field>
          <Field label={t('classes.dialog.academicYear')}>
            <Select
              value={values.academicYear}
              onChange={(event) => set('academicYear')(event.target.value)}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="yd-class-form-foot">
          <Button tone="quiet" onClick={() => onOpenChange(false)} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button tone="primary" type="submit" loading={busy} disabled={busy}>
            {editing ? t('classes.dialog.save') : t('classes.dialog.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
