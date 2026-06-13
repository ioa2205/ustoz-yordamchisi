'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  PageContainer,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
  cn,
} from '@app/ui'
import { useGenerateLesson } from './hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import { useClassroomSyllabus } from '@/features/syllabus/hooks'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'
import { Reveal } from '@/lib/motion'

type Step = 1 | 2 | 3

const NONE = '__none__'

export function LessonWizard() {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const router = useRouter()

  const [step, setStep] = useState<Step>(1)
  const [form, setForm] = useState({
    subject: '',
    gradeLevel: '',
    topic: '',
    language: 'en' as 'en' | 'ru' | 'uz',
    durationMinutes: 45,
    classroomId: '',
    topicId: '',
    extraContext: '',
  })

  const classrooms = useClassrooms({ archived: false, pageSize: 50 })
  const syllabus = useClassroomSyllabus(form.classroomId || undefined)
  const generate = useGenerateLesson()

  const topicList = useMemo(() => {
    const units = syllabus.data?.units ?? []
    return units.flatMap((u) =>
      u.topics.map((tp) => ({ id: tp.id, label: `${u.title} · ${tp.title}` })),
    )
  }, [syllabus.data])

  /** When the lesson job completes the result contains the persisted row id. */
  useEffect(() => {
    if (generate.job?.status === 'completed') {
      const id =
        (generate.job.result as { id?: string; lessonId?: string } | undefined)?.id ??
        (generate.job.result as { id?: string; lessonId?: string } | undefined)?.lessonId
      if (id) {
        toast.success(tc('saved'))
        router.push(`/lessons/${id}`)
      }
    } else if (generate.job?.status === 'failed') {
      toast.error(generate.job.error?.message ?? tc('saveFailed'))
    }
  }, [generate.job, router, tc])

  const canAdvance =
    (step === 1 && form.subject.trim() && form.topic.trim() && form.gradeLevel.trim()) ||
    step === 2 ||
    step === 3

  const handleSubmit = () => {
    if (!form.subject.trim() || !form.topic.trim() || !form.gradeLevel.trim()) {
      toast.error(t('subject'))
      return
    }
    // `/lessons/generate` validates the nested `{ language, input, options? }`
    // envelope (strict). Send only the supported fields; the syllabus topic
    // picked in step 2 is folded into the free-text notes since the endpoint
    // has no first-class topicId/classroomId binding.
    const topicLabel = topicList.find((tp) => tp.id === form.topicId)?.label
    const notes = [form.extraContext.trim(), topicLabel ? `Syllabus: ${topicLabel}` : '']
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

  const classroomList: Array<{ id: string; name: string }> = useMemo(() => {
    const pages = classrooms.data?.pages ?? []
    return pages.flatMap((p) =>
      (p.items ?? []).map((c) => ({ id: c.id, name: c.name })),
    )
  }, [classrooms.data])

  const streamingPreview = useMemo(() => {
    const r = generate.job?.result as { preview?: string } | undefined
    return r?.preview ?? null
  }, [generate.job])

  const isStreaming =
    generate.job?.status === 'queued' || generate.job?.status === 'active'

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t('title')}
        title={t('wizardTitle')}
        description={t('description')}
        actions={
          <AppButton variant="ghost" onClick={() => router.push('/lessons')}>
            <ChevronLeft className="size-4" />
            {tc('back')}
          </AppButton>
        }
      />

      <ol className="flex items-center gap-2 sm:gap-3">
        {[1, 2, 3].map((n, i) => {
          const state = step > n ? 'done' : step === n ? 'current' : 'upcoming'
          const label = n === 1 ? t('wizardStep1') : n === 2 ? t('wizardStep2') : t('wizardStep3')
          return (
            <li key={n} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-colors',
                    state === 'done' && 'border-accent bg-accent text-accent-foreground',
                    state === 'current' && 'border-accent text-accent',
                    state === 'upcoming' && 'border-border text-muted-foreground',
                  )}
                >
                  {state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : n}
                </span>
                <span
                  className={cn(
                    'hidden truncate text-sm sm:inline',
                    state === 'upcoming' ? 'text-muted-foreground' : 'font-medium text-foreground',
                  )}
                >
                  {label}
                </span>
              </div>
              {i < 2 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-px flex-1 transition-colors',
                    step > n ? 'bg-accent' : 'bg-border',
                  )}
                />
              ) : null}
            </li>
          )
        })}
      </ol>

      {step === 1 ? (
        <Reveal as="div">
        <Card>
          <CardHeader>
            <CardTitle>{t('wizardStep1')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="subject">{t('subject')}</Label>
              <Input
                id="subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder={t('subjectPlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grade">{t('gradeLevel')}</Label>
              <Input
                id="grade"
                value={form.gradeLevel}
                onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })}
                placeholder={t('gradeLevelPlaceholder')}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="topic">{t('topic')}</Label>
              <Input
                id="topic"
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder={t('topicPlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="duration">{t('duration')}</Label>
              <Input
                id="duration"
                type="number"
                min={5}
                max={240}
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm({ ...form, durationMinutes: Number(e.target.value) || 45 })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lang">{tc('languageLabel')}</Label>
              <Select
                value={form.language}
                onValueChange={(v) =>
                  setForm({ ...form, language: v as 'en' | 'ru' | 'uz' })
                }
              >
                <SelectTrigger id="lang">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">{tc('languageEnglish')}</SelectItem>
                  <SelectItem value="ru">{tc('languageRussian')}</SelectItem>
                  <SelectItem value="uz">{tc('languageUzbek')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
        </Reveal>
      ) : null}

      {step === 2 ? (
        <Reveal as="div">
        <Card>
          <CardHeader>
            <CardTitle>{t('wizardStep2')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="classroom">{t('classroom')}</Label>
              <Select
                value={form.classroomId || NONE}
                onValueChange={(v) =>
                  setForm({
                    ...form,
                    classroomId: v === NONE ? '' : v,
                    topicId: '',
                  })
                }
              >
                <SelectTrigger id="classroom">
                  <SelectValue placeholder={t('classroomNone')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t('classroomNone')}</SelectItem>
                  {classroomList.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="syl-topic">{t('syllabusTopic')}</Label>
              <Select
                value={form.topicId || NONE}
                onValueChange={(v) =>
                  setForm({ ...form, topicId: v === NONE ? '' : v })
                }
                disabled={!form.classroomId || topicList.length === 0}
              >
                <SelectTrigger id="syl-topic">
                  <SelectValue placeholder={t('syllabusTopicNone')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t('syllabusTopicNone')}</SelectItem>
                  {topicList.map((tp) => (
                    <SelectItem key={tp.id} value={tp.id}>
                      {tp.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="extra">{t('extraContext')}</Label>
              <Textarea
                id="extra"
                value={form.extraContext}
                onChange={(e) => setForm({ ...form, extraContext: e.target.value })}
                placeholder={t('extraContextPlaceholder')}
                rows={4}
              />
            </div>
          </CardContent>
        </Card>
        </Reveal>
      ) : null}

      {step === 3 ? (
        <Reveal as="div" className="space-y-4">
          <Card className="border-ai/30 bg-ai-soft/40">
            <CardHeader>
              <CardTitle>{t('wizardStep3')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">{t('subject')}</dt>
                  <dd className="font-medium">{form.subject || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('topic')}</dt>
                  <dd className="font-medium">{form.topic || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('gradeLevel')}</dt>
                  <dd className="font-medium">{form.gradeLevel || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('duration')}</dt>
                  <dd className="font-medium">{form.durationMinutes} min</dd>
                </div>
              </dl>
              <AppButton
                variant="ai"
                size="lg"
                onClick={handleSubmit}
                disabled={generate.isPending || isStreaming}
                className="w-full transition-transform active:scale-[0.98] sm:w-auto"
              >
                <Sparkles className="size-4" />
                {generate.isPending || isStreaming
                  ? t('generating')
                  : t('generateButton')}
              </AppButton>
            </CardContent>
          </Card>

          {generate.jobId ? (
            <JobProgressCard
              job={generate.job}
              previewText={streamingPreview}
              doneTitle={tc('saved')}
              failedTitle={tc('saveFailed')}
              onRetry={handleSubmit}
            />
          ) : null}
        </Reveal>
      ) : null}

      <div className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-border bg-background/85 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:py-2 lg:backdrop-blur-none">
        <AppButton
          variant="ghost"
          onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
          disabled={step === 1}
        >
          <ChevronLeft className="size-4" />
          {tc('back')}
        </AppButton>
        {step < 3 ? (
          <AppButton
            onClick={() => setStep((s) => ((s + 1) as Step))}
            disabled={!canAdvance}
          >
            {step === 1 ? t('wizardStep2') : t('wizardStep3')}
            <ChevronRight className="size-4" />
          </AppButton>
        ) : null}
      </div>
    </PageContainer>
  )
}
