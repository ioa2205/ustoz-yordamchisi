'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { JobStatus } from '@app/types'
import { toast } from '@app/ui'
import { Field, Input, Select, Textarea } from '@/components/ua'
import { JobProgressCard } from './JobProgressCard'
import {
  GradeSelect,
  LanguagePicker,
  WizardFrame,
  WizardIdle,
  focusFirstInvalid,
  useDefaultContentLanguage,
  type ContentLanguage,
} from './WizardFrame'
import { routes, type DocKind } from '@/lib/routes'

export interface ContentWizardInitial {
  topic?: string | undefined
  subject?: string | undefined
  grade?: string | undefined
}

export interface ContentWizardValues {
  title: string
  subject: string
  gradeLevel: string
  language: ContentLanguage
  topic: string
  extra: string
  count: number
}

interface Generator {
  enqueue: (body: Record<string, unknown>) => void
  isPending: boolean
  jobId?: string | undefined
  job: JobStatus | null | undefined
}

/**
 * The shared form behind "new material / presentation / test": subject,
 * grade, language, topic, an optional title, a count (slides, questions),
 * and a kind-specific block on top (the material's type).
 */
export function ContentWizard({
  ns,
  kind,
  initial,
  generate,
  count,
  toBody,
  top,
}: {
  /** `content.<ns>` holds this kind's words. */
  ns: 'resources' | 'presentations' | 'quizzes'
  kind: Exclude<DocKind, 'lesson'>
  initial?: ContentWizardInitial | undefined
  generate: Generator
  /** Slides or questions: the label, the choices and the default. */
  count?: { label: string; options: number[]; value: number } | undefined
  toBody: (values: ContentWizardValues) => Record<string, unknown>
  top?: ReactNode
}) {
  const t = useTranslations(`content.${ns}`)
  const tc = useTranslations('content.common')
  const w = useTranslations('content.common.wizard')
  const common = useTranslations('common')
  const router = useRouter()
  const defaultLanguage = useDefaultContentLanguage()
  const formId = `${ns}-form`

  const [values, setValues] = useState<ContentWizardValues>({
    title: '',
    subject: initial?.subject ?? '',
    gradeLevel: initial?.grade ?? '',
    language: defaultLanguage,
    topic: initial?.topic ?? '',
    extra: '',
    count: count?.value ?? 0,
  })
  const [errors, setErrors] = useState<{ subject?: string | undefined; topic?: string | undefined }>({})

  useEffect(() => {
    if (generate.job?.status === 'completed') {
      const id = (generate.job.result as { id?: string } | undefined)?.id
      if (id) router.push(routes.doc(kind, id))
    } else if (generate.job?.status === 'failed') {
      toast.error(w('failedTitle'))
    }
  }, [generate.job, router, kind, w])

  const set = <K extends keyof ContentWizardValues>(key: K) => (value: ContentWizardValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (key === 'subject' || key === 'topic') setErrors((current) => ({ ...current, [key]: undefined }))
  }

  function submit() {
    const found = {
      subject: values.subject.trim() ? undefined : w('required'),
      topic: values.topic.trim() ? undefined : w('required'),
    }
    setErrors(found)
    if (found.subject || found.topic) {
      focusFirstInvalid(formId)
      return
    }
    generate.enqueue(toBody(values))
  }

  const running = generate.isPending || generate.job?.status === 'queued' || generate.job?.status === 'active'

  return (
    <WizardFrame
      formId={formId}
      listHref={routes.library({ type: kind })}
      listLabel={t('title')}
      title={t('wizardTitle')}
      sub={t('wizardSub')}
      submitLabel={running ? tc('thinking') : t('generateButton')}
      busy={running}
      onSubmit={submit}
      canvas={
        <JobProgressCard
          job={generate.jobId ? generate.job ?? null : null}
          idle={<WizardIdle items={t.raw('produces') as string[]} />}
          doneTitle={w('doneTitle')}
          doneBody={w('doneBody')}
          failedTitle={w('failedTitle')}
          onRetry={submit}
        />
      }
    >
      {top}
      <div className="ua-form-grid" data-cols="2">
        <Field label={w('subject')} error={errors.subject} id="subject">
          <Input
            value={values.subject}
            onChange={(e) => set('subject')(e.target.value)}
            placeholder={w('subjectPlaceholder')}
            maxLength={120}
          />
        </Field>
        <Field label={w('grade')} optional={common('optional')} id="grade">
          <GradeSelect value={values.gradeLevel} onChange={set('gradeLevel')} />
        </Field>
        <Field label={w('topic')} error={errors.topic} id="topic" className="ua-span-all">
          <Input
            value={values.topic}
            onChange={(e) => set('topic')(e.target.value)}
            placeholder={w('topicPlaceholder')}
            maxLength={200}
          />
        </Field>
        <Field label={w('title')} optional={common('optional')} hint={w('titleHint')} className="ua-span-all">
          <Input value={values.title} onChange={(e) => set('title')(e.target.value)} maxLength={200} />
        </Field>
        {count ? (
          <Field label={count.label}>
            <Select value={values.count} onChange={(e) => set('count')(Number(e.target.value))}>
              {count.options.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <LanguagePicker value={values.language} onChange={set('language')} />
        <Field label={w('extra')} optional={common('optional')} className="ua-span-all">
          <Textarea
            value={values.extra}
            onChange={(e) => set('extra')(e.target.value)}
            placeholder={w('extraPlaceholder')}
            rows={3}
            maxLength={2000}
          />
        </Field>
      </div>
    </WizardFrame>
  )
}
