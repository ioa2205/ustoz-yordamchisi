'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { toast } from '@app/ui'
import { Field, Input, Select, Textarea } from '@/components/ua'
import { useClassrooms } from '@/features/classrooms/hooks'
import { useClassroomSyllabus } from '@/features/syllabus/hooks'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'
import { getFromCacheList } from '@/features/_shared/format'
import {
  GradeSelect,
  LanguagePicker,
  WizardFrame,
  WizardIdle,
  focusFirstInvalid,
} from '@/features/_shared/WizardFrame'
import {
  useDefaultContentLanguage,
  type ContentLanguage,
} from '@/features/_shared/useDefaultContentLanguage'
import { useGenerateLesson } from './hooks'
import { routes } from '@/lib/routes'

const DURATIONS = [30, 40, 45, 60, 80, 90]
const FORM_ID = 'lesson-form'

export interface LessonWizardInitial {
  topic?: string | undefined
  subject?: string | undefined
  classroomId?: string | undefined
  grade?: string | undefined
}

/**
 * A new lesson plan (concept 20, left side): one form, then the plan is
 * generated beside it and opens in the editor. Links may prefill it, e.g.
 * "Prepare the lesson" on Today passes the class and the topic.
 */
export function LessonWizard({ initial }: { initial?: LessonWizardInitial | undefined } = {}) {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const w = useTranslations('content.common.wizard')
  const common = useTranslations('common')
  const router = useRouter()
  const generate = useGenerateLesson()
  const defaultLanguage = useDefaultContentLanguage()

  const [form, setForm] = useState({
    subject: initial?.subject ?? '',
    gradeLevel: initial?.grade ?? '',
    topic: initial?.topic ?? '',
    language: defaultLanguage as ContentLanguage,
    durationMinutes: 45,
    classroomId: initial?.classroomId ?? '',
    extraContext: '',
  })
  const [errors, setErrors] = useState<{ subject?: string | undefined; gradeLevel?: string | undefined; topic?: string | undefined }>({})

  // Same params as Today and the class list, so they share a cache.
  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })
  const classrooms = useMemo(() => getFromCacheList<Classroom>(classroomsQuery.data?.pages), [classroomsQuery.data])
  const syllabus = useClassroomSyllabus(form.classroomId || undefined)

  const topics = useMemo(
    () => (syllabus.data?.units ?? []).flatMap((unit) => unit.topics.map((topic) => topic.title)),
    [syllabus.data],
  )
  const subjects = useMemo(
    () => [...new Set(classrooms.map((c) => c.subject?.trim()).filter((s): s is string => Boolean(s)))],
    [classrooms],
  )

  // A class from the link (or picked) fills in what it knows, once.
  useEffect(() => {
    const picked = classrooms.find((c) => c.id === form.classroomId)
    if (!picked) return
    setForm((current) => ({
      ...current,
      subject: current.subject || picked.subject || '',
      gradeLevel: current.gradeLevel || (picked.gradeLevel && /^\d{1,2}$/.test(picked.gradeLevel) ? picked.gradeLevel : ''),
    }))
  }, [form.classroomId, classrooms])

  // The job's result carries the saved lesson's id: open it.
  useEffect(() => {
    if (generate.job?.status === 'completed') {
      const result = generate.job.result as { id?: string; lessonId?: string } | undefined
      const id = result?.id ?? result?.lessonId
      if (id) router.push(routes.doc('lesson', id))
    } else if (generate.job?.status === 'failed') {
      toast.error(tc('wizard.failedTitle'))
    }
  }, [generate.job, router, tc])

  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  function submit() {
    const found = {
      subject: form.subject.trim() ? undefined : w('required'),
      gradeLevel: form.gradeLevel.trim() ? undefined : w('required'),
      topic: form.topic.trim() ? undefined : w('required'),
    }
    setErrors(found)
    if (found.subject || found.gradeLevel || found.topic) {
      focusFirstInvalid(FORM_ID)
      return
    }
    // `/lessons/generate` takes a strict `{ language, input }` envelope; the
    // class context travels in the free-text notes.
    const picked = classrooms.find((c) => c.id === form.classroomId)
    const notes = [form.extraContext.trim(), picked ? `${w('classroom')}: ${picked.name}` : '']
      .filter(Boolean)
      .join('\n')
    generate.enqueue({
      language: form.language,
      input: {
        subject: form.subject.trim(),
        gradeLevel: form.gradeLevel.trim(),
        topic: form.topic.trim(),
        durationMinutes: form.durationMinutes,
        ...(notes ? { notes } : {}),
      },
    })
  }

  const running = generate.isPending || generate.job?.status === 'queued' || generate.job?.status === 'active'
  const preview = (generate.job?.result as { preview?: string } | undefined)?.preview ?? null

  return (
    <WizardFrame
      formId={FORM_ID}
      listHref={routes.library({ type: 'lesson' })}
      listLabel={t('title')}
      title={t('wizardTitle')}
      sub={t('wizardSub')}
      submitLabel={running ? tc('thinking') : t('generateButton')}
      busy={running}
      onSubmit={submit}
      canvas={
        <JobProgressCard
          job={generate.jobId ? generate.job : null}
          previewText={preview}
          idle={<WizardIdle items={t.raw('produces') as string[]} />}
          doneTitle={w('doneTitle')}
          doneBody={w('doneBody')}
          failedTitle={w('failedTitle')}
          onRetry={submit}
        />
      }
    >
      <div className="ua-form-grid" data-cols="2">
        <Field label={w('classroom')} optional={common('optional')} hint={w('classroomHint')} className="ua-span-all">
          <Select value={form.classroomId} onChange={(e) => set('classroomId')(e.target.value)}>
            <option value="">{w('classroomNone')}</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.subject && !c.name.toLowerCase().includes(c.subject.toLowerCase()) ? `${c.name} • ${c.subject}` : c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={w('subject')} error={errors.subject} id="subject">
          <Input
            value={form.subject}
            onChange={(e) => set('subject')(e.target.value)}
            placeholder={w('subjectPlaceholder')}
            list="lesson-subjects"
            maxLength={120}
          />
        </Field>
        <Field label={w('grade')} error={errors.gradeLevel} id="grade">
          <GradeSelect value={form.gradeLevel} onChange={set('gradeLevel')} />
        </Field>
        <Field label={w('topic')} error={errors.topic} id="topic" className="ua-span-all">
          <Input
            value={form.topic}
            onChange={(e) => set('topic')(e.target.value)}
            placeholder={w('topicPlaceholder')}
            list={topics.length ? 'lesson-topics' : undefined}
            maxLength={200}
          />
        </Field>
        <Field label={t('duration')}>
          <Select value={form.durationMinutes} onChange={(e) => set('durationMinutes')(Number(e.target.value))}>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {t('durationValue', { count: minutes })}
              </option>
            ))}
          </Select>
        </Field>
        <LanguagePicker value={form.language} onChange={set('language')} />
        <Field label={w('extra')} optional={common('optional')} className="ua-span-all">
          <Textarea
            value={form.extraContext}
            onChange={(e) => set('extraContext')(e.target.value)}
            placeholder={w('extraPlaceholder')}
            rows={3}
            maxLength={2000}
          />
        </Field>
      </div>
      <datalist id="lesson-subjects">
        {subjects.map((subject) => (
          <option key={subject} value={subject} />
        ))}
      </datalist>
      <datalist id="lesson-topics">
        {topics.map((topic) => (
          <option key={topic} value={topic} />
        ))}
      </datalist>
    </WizardFrame>
  )
}
