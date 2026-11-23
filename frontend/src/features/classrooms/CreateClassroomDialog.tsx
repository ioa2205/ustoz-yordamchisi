'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { Button, Field, Input, Select, UaDialog } from '@/components/ua'
import { useCreateClassroom, useUpdateClassroom } from './hooks'
import { schoolYearOf } from './class-pulse'
import { routes } from '@/lib/routes'

const GRADES = Array.from({ length: 11 }, (_, index) => String(index + 1))

interface Values {
  name: string
  subject: string
  gradeLevel: string
  academicYear: string
}

/**
 * Create a class, or edit one (`classroom`). Grade and school year are
 * picked, not typed, so they read the same across every class.
 */
export function CreateClassroomDialog({
  open,
  onOpenChange,
  classroom,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  classroom?: Classroom | undefined
}) {
  const t = useTranslations('classroom.create')
  const common = useTranslations('common')
  const router = useRouter()
  const create = useCreateClassroom()
  const update = useUpdateClassroom()
  const editing = Boolean(classroom)

  const thisYear = schoolYearOf()
  const [values, setValues] = useState<Values>({ name: '', subject: '', gradeLevel: '', academicYear: thisYear })
  const [errors, setErrors] = useState<{ name?: string | undefined; subject?: string | undefined }>({})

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

  // This year, the next, the last, and whatever the class already carries.
  const start = Number(thisYear.slice(0, 4))
  const years = [`${start}–${start + 1}`, `${start + 1}–${start + 2}`, `${start - 1}–${start}`]
  if (values.academicYear && !years.includes(values.academicYear)) years.push(values.academicYear)

  const busy = create.isPending || update.isPending
  const set = (key: keyof Values) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (key === 'name' || key === 'subject') setErrors((current) => ({ ...current, [key]: undefined }))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const name = values.name.trim()
    const subject = values.subject.trim()
    const found = {
      name: name ? undefined : t('nameRequired'),
      subject: subject ? undefined : t('subjectRequired'),
    }
    setErrors(found)
    if (found.name || found.subject) return

    const body = {
      name,
      subject,
      gradeLevel: values.gradeLevel || null,
      academicYear: values.academicYear || null,
    }
    try {
      if (classroom) {
        await update.mutateAsync({ id: classroom.id, body })
        onOpenChange(false)
      } else {
        const created = await create.mutateAsync(body)
        onOpenChange(false)
        if (created?.id) router.push(routes.class(created.id))
      }
    } catch {
      /* the global handler says what went wrong */
    }
  }

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t('editTitle') : t('title')}
      closeLabel={common('close')}
    >
      <form id="class-form" className="ua-form" onSubmit={onSubmit} noValidate>
        <div className="ua-form-grid" data-cols="2">
          <Field label={t('name')} error={errors.name}>
            <Input
              value={values.name}
              onChange={(e) => set('name')(e.target.value)}
              placeholder={t('namePlaceholder')}
              maxLength={120}
              autoFocus
            />
          </Field>
          <Field label={t('subject')} error={errors.subject}>
            <Input
              value={values.subject}
              onChange={(e) => set('subject')(e.target.value)}
              placeholder={t('subjectPlaceholder')}
              maxLength={120}
            />
          </Field>
          <Field label={t('gradeLevel')} optional={common('optional')}>
            <Select value={values.gradeLevel} onChange={(e) => set('gradeLevel')(e.target.value)}>
              <option value="">{t('gradeNone')}</option>
              {GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {t('gradeOption', { grade })}
                </option>
              ))}
              {values.gradeLevel && !GRADES.includes(values.gradeLevel) ? (
                <option value={values.gradeLevel}>{values.gradeLevel}</option>
              ) : null}
            </Select>
          </Field>
          <Field label={t('academicYear')}>
            <Select value={values.academicYear} onChange={(e) => set('academicYear')(e.target.value)}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="ua-form-actions">
          <Button onClick={() => onOpenChange(false)} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button tone="primary" type="submit" busy={busy} disabled={busy}>
            {editing ? t('save') : t('submit')}
          </Button>
        </div>
      </form>
    </UaDialog>
  )
}
