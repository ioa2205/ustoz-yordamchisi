'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Sparkles } from 'lucide-react'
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
} from '@app/ui'
import { useGenerateQuiz } from './hooks'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'
import { Reveal } from '@/lib/motion'

export function QuizWizard() {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const router = useRouter()
  const generate = useGenerateQuiz()

  const [form, setForm] = useState({
    title: '',
    subject: '',
    gradeLevel: '',
    language: 'en' as 'en' | 'ru' | 'uz',
    questionCount: 10,
    topic: '',
    extra: '',
  })

  useEffect(() => {
    if (generate.job?.status === 'completed') {
      const id = (generate.job.result as { id?: string } | undefined)?.id
      if (id) {
        toast.success(tc('saved'))
        router.push(`/quizzes/${id}`)
      }
    } else if (generate.job?.status === 'failed') {
      toast.error(generate.job.error?.message ?? tc('saveFailed'))
    }
  }, [generate.job, router, tc])

  const handleSubmit = () => {
    if (!form.subject.trim() || !form.topic.trim()) {
      toast.error('Subject and topic are required')
      return
    }
    generate.enqueue({
      title: form.title.trim() || form.topic.trim(),
      subject: form.subject.trim(),
      gradeLevel: form.gradeLevel.trim() || undefined,
      language: form.language,
      questionCount: form.questionCount,
      topic: form.topic.trim(),
      extraContext: form.extra.trim() || undefined,
    })
  }

  const isRunning =
    generate.isPending ||
    generate.job?.status === 'queued' ||
    generate.job?.status === 'active'

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t('title')}
        title={t('wizardTitle')}
        description={t('description')}
        actions={
          <AppButton variant="ghost" onClick={() => router.push('/quizzes')}>
            <ChevronLeft className="size-4" />
            {tc('back')}
          </AppButton>
        }
      />

      <Reveal as="div">
      <Card>
        <CardHeader>
          <CardTitle>{t('newButton')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="subject">{tc('subjectFilter')}</Label>
            <Input
              id="subject"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="grade">{tc('gradeFilter')}</Label>
            <Input
              id="grade"
              value={form.gradeLevel}
              onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="count">{t('questionCount')}</Label>
            <Input
              id="count"
              type="number"
              min={3}
              max={50}
              value={form.questionCount}
              onChange={(e) =>
                setForm({ ...form, questionCount: Number(e.target.value) || 10 })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lang">{tc('languageLabel')}</Label>
            <Select
              value={form.language}
              onValueChange={(v) => setForm({ ...form, language: v as 'en' | 'ru' | 'uz' })}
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
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="topic">Topic</Label>
            <Input
              id="topic"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="extra">Notes</Label>
            <Textarea
              id="extra"
              rows={3}
              value={form.extra}
              onChange={(e) => setForm({ ...form, extra: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>
      </Reveal>

      {generate.jobId ? (
        <JobProgressCard job={generate.job} onRetry={handleSubmit} />
      ) : null}

      <div className="sticky bottom-0 z-20 flex items-center justify-end gap-3 border-t border-border bg-background/85 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:py-2 lg:backdrop-blur-none">
        <AppButton
          variant="ai"
          size="lg"
          onClick={handleSubmit}
          disabled={isRunning}
          className="w-full transition-transform active:scale-[0.98] sm:w-auto"
        >
          <Sparkles className="size-4" />
          {isRunning ? tc('loading') : t('generateButton')}
        </AppButton>
      </div>
    </PageContainer>
  )
}
