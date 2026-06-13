'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Plus, ScanLine, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Label,
  LoadingState,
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
import { useDeleteQuiz, useQuiz, useUpdateQuiz } from './hooks'
import { QuizScanModal } from './QuizScanModal'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { StickyActionBar } from '@/features/_shared/StickyActionBar'
import { Reveal } from '@/lib/motion'

const QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'SHORT_ANSWER',
  'TRUE_FALSE',
  'OPEN_ENDED',
] as const

type QuestionType = (typeof QUESTION_TYPES)[number]

interface QuizQuestion {
  prompt: string
  type: QuestionType
  choices?: string[] | undefined
  answer?: string | string[] | boolean | undefined
  points?: number | undefined
  rationale?: string | undefined
}

interface QuizShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  questions?: QuizQuestion[]
  tags?: string[]
}

export function QuizEditor({ quizId }: { quizId: string }) {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const { data, isLoading, isError, refetch } = useQuiz(quizId)
  const update = useUpdateQuiz()
  const del = useDeleteQuiz()

  const quiz = (data ?? {}) as QuizShape
  const { draft, setDraft } = useEntityDraft<QuizShape>(
    data as QuizShape | undefined,
    quizId,
  )
  const [scanOpen, setScanOpen] = useState(false)

  const commit = (patch: Partial<QuizShape>) => {
    update.mutate(
      { id: quizId, body: patch as Record<string, unknown> },
      {
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : tc('saveFailed')),
      },
    )
  }

  const handleDelete = () => {
    if (typeof window !== 'undefined' && !window.confirm(tc('delete'))) return
    del.mutate(quizId, {
      onSuccess: () => {
        toast.success(tc('saved'))
        if (typeof window !== 'undefined') window.location.assign('/quizzes')
      },
    })
  }

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    const next = (draft.questions ?? []).map((q, i) =>
      i === idx ? { ...q, ...patch } : q,
    )
    setDraft({ ...draft, questions: next })
  }

  const commitQuestions = (next: QuizQuestion[]) => {
    setDraft({ ...draft, questions: next })
    commit({ questions: next })
  }

  if (isLoading) return <LoadingState />
  if (isError) return <ErrorState title={tc('saveFailed')} onRetry={() => refetch()} />

  const questions = draft.questions ?? []

  return (
    <PageContainer>
      <PageHeader
        title={
          <Input
            value={draft.title ?? ''}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            onBlur={() => {
              if ((draft.title ?? '') !== (quiz.title ?? '')) {
                commit({ title: draft.title ?? '' })
              }
            }}
            aria-label="Title"
            className="h-auto border-0 bg-transparent p-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
            placeholder={tc('untitled')}
          />
        }
        description={[quiz.subject, quiz.gradeLevel].filter(Boolean).join(' · ')}
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            <AppButton variant="ghost" asChild>
              <Link href="/quizzes">
                <ChevronLeft className="size-4" />
                {tc('back')}
              </Link>
            </AppButton>
            <AppButton variant="ai" onClick={() => setScanOpen(true)}>
              <ScanLine className="size-4" />
              {t('scanPaperTitle')}
            </AppButton>
            <AppButton variant="ghost" onClick={handleDelete}>
              <Trash2 className="size-4" />
            </AppButton>
          </div>
        }
      />

      <Reveal as="div" className="space-y-3">
        {questions.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-between py-6">
              <p className="text-sm text-muted-foreground">
                {tc('noResultsTitle')}
              </p>
              <AppButton
                onClick={() => {
                  commitQuestions([
                    ...questions,
                    { prompt: '', type: 'MULTIPLE_CHOICE', choices: ['', ''] },
                  ])
                }}
              >
                <Plus className="size-4" />
                {t('addQuestion')}
              </AppButton>
            </CardContent>
          </Card>
        ) : null}

        {questions.map((q, idx) => (
          <Card key={idx}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm">
                {idx + 1}. {t('question')}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={q.points ?? 1}
                  onChange={(e) =>
                    updateQuestion(idx, { points: Number(e.target.value) || 0 })
                  }
                  onBlur={() => commit({ questions })}
                  className="w-16"
                  aria-label={t('points')}
                />
                <AppButton
                  size="sm"
                  variant="ghost"
                  onClick={() => commitQuestions(questions.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="size-4" />
                </AppButton>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <Textarea
                  value={q.prompt}
                  onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                  onBlur={() => commit({ questions })}
                  placeholder={t('question')}
                  rows={2}
                />
                <Select
                  value={q.type}
                  onValueChange={(v) => {
                    const type = v as QuestionType
                    const patch: Partial<QuizQuestion> = { type }
                    if (type === 'MULTIPLE_CHOICE') {
                      patch.choices = q.choices ?? ['', '']
                    }
                    updateQuestion(idx, patch)
                    commit({ questions })
                  }}
                >
                  <SelectTrigger aria-label={t('questionType')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {QUESTION_TYPES.map((qt) => (
                      <SelectItem key={qt} value={qt}>
                        {t(`type${qt}` as 'typeMULTIPLE_CHOICE')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {q.type === 'MULTIPLE_CHOICE' ? (
                <div className="space-y-2">
                  <Label className="text-xs">{t('choices')}</Label>
                  {(q.choices ?? []).map((choice, cIdx) => (
                    <div key={cIdx} className="flex items-center gap-2">
                      <Input
                        value={choice}
                        onChange={(e) => {
                          const next = [...(q.choices ?? [])]
                          next[cIdx] = e.target.value
                          updateQuestion(idx, { choices: next })
                        }}
                        onBlur={() => commit({ questions })}
                      />
                      <AppButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const next = (q.choices ?? []).filter((_, i) => i !== cIdx)
                          updateQuestion(idx, { choices: next })
                          commit({ questions })
                        }}
                      >
                        <Trash2 className="size-4" />
                      </AppButton>
                    </div>
                  ))}
                  <AppButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      updateQuestion(idx, { choices: [...(q.choices ?? []), ''] })
                      commit({ questions })
                    }}
                  >
                    <Plus className="size-4" />
                    {t('addChoice')}
                  </AppButton>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`q-${idx}-answer`} className="text-xs">
                    {t('correctAnswer')}
                  </Label>
                  <Input
                    id={`q-${idx}-answer`}
                    value={
                      Array.isArray(q.answer)
                        ? q.answer.join(', ')
                        : q.answer == null
                          ? ''
                          : String(q.answer)
                    }
                    onChange={(e) => updateQuestion(idx, { answer: e.target.value })}
                    onBlur={() => commit({ questions })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`q-${idx}-rationale`} className="text-xs">
                    {t('rationale')}
                  </Label>
                  <Input
                    id={`q-${idx}-rationale`}
                    value={q.rationale ?? ''}
                    onChange={(e) => updateQuestion(idx, { rationale: e.target.value })}
                    onBlur={() => commit({ questions })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {questions.length > 0 ? (
          <div>
            <AppButton
              variant="outline"
              onClick={() =>
                commitQuestions([
                  ...questions,
                  { prompt: '', type: 'MULTIPLE_CHOICE', choices: ['', ''] },
                ])
              }
            >
              <Plus className="size-4" />
              {t('addQuestion')}
            </AppButton>
          </div>
        ) : null}
      </Reveal>

      <StickyActionBar>
        <AppButton variant="ghost" size="icon" asChild>
          <Link href="/quizzes" aria-label={tc('back')}>
            <ChevronLeft className="size-5" />
          </Link>
        </AppButton>
        <AppButton variant="ai" className="flex-1" onClick={() => setScanOpen(true)}>
          <ScanLine className="size-4" />
          {t('scanPaperTitle')}
        </AppButton>
        <AppButton
          variant="outline"
          size="icon"
          onClick={handleDelete}
          aria-label={tc('delete')}
          className="text-destructive"
        >
          <Trash2 className="size-5" />
        </AppButton>
      </StickyActionBar>

      <QuizScanModal quizId={quizId} open={scanOpen} onOpenChange={setScanOpen} />
    </PageContainer>
  )
}
