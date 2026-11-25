'use client'

import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { Field, Input, Select } from '@/components/desk'
import { GRADES } from '@/features/_shared/content-list/content-types'
import type { CreateErrors } from '../create-request'

export function ClassPicker({
  classroomId,
  classrooms,
  subject,
  grade,
  subjectOptions,
  errors,
  requiredGrade,
  onClassroomChange,
  onSubjectChange,
  onGradeChange,
}: {
  classroomId: string | null
  classrooms: Classroom[]
  subject: string
  grade: string
  subjectOptions: string[]
  errors: CreateErrors
  requiredGrade: boolean
  onClassroomChange: (classroomId: string | null) => void
  onSubjectChange: (subject: string) => void
  onGradeChange: (grade: string) => void
}) {
  const t = useTranslations('app.create.fields')
  const te = useTranslations('app.create.errors')
  const knownGrades: readonly string[] = GRADES

  return (
    <>
      <Field label={t('class')} hint={t('classHint')} id="classroomId">
        <Select
          value={classroomId ?? ''}
          onChange={(event) => onClassroomChange(event.target.value || null)}
        >
          <option value="">{t('classNone')}</option>
          {classrooms.map((c) => (
            <option key={c.id} value={c.id}>
              {c.subject && !c.name.toLowerCase().includes(c.subject.toLowerCase())
                ? `${c.name} · ${c.subject}`
                : c.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="yd-create-row">
        <Field
          id="subject"
          label={t('subject')}
          error={errors.subject ? te(errors.subject) : undefined}
        >
          <Input
            value={subject}
            onChange={(event) => onSubjectChange(event.target.value)}
            placeholder={t('subjectPlaceholder')}
            list={subjectOptions.length > 0 ? 'create-subjects' : undefined}
            maxLength={120}
          />
        </Field>

        <Field
          id="grade"
          label={t('grade')}
          optional={!requiredGrade ? t('notesOptional') : undefined}
          error={errors.grade ? te(errors.grade) : undefined}
        >
          <Select value={grade} onChange={(event) => onGradeChange(event.target.value)}>
            <option value="">{t('gradePick')}</option>
            {knownGrades.map((item) => (
              <option key={item} value={item}>
                {t('gradeOption', { grade: item })}
              </option>
            ))}
            {grade && !knownGrades.includes(grade) ? (
              <option value={grade}>{grade}</option>
            ) : null}
          </Select>
        </Field>
      </div>

      {subjectOptions.length > 0 ? (
        <datalist id="create-subjects">
          {subjectOptions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      ) : null}
    </>
  )
}
