'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ScanLine } from 'lucide-react'
import { toast } from '@app/ui'
import { Button } from '@/components/desk'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useExportDownload } from '@/features/_shared/useExportDownload'
import {
  useDeleteQuiz,
  useExportQuiz,
  useQuiz,
  useUpdateQuiz,
} from '@/features/quizzes/hooks'
import { routes } from '@/lib/routes'
import { DocFrame } from '../DocFrame'
import { DocMoreMenu } from '../parts/DocMoreMenu'
import { ExportMenu } from '../parts/ExportMenu'
import { saveStatusOf, type QuizQuestionShape, type QuizShape } from '../parts/doc-helpers'
import { QuizBody, QuizDetailsExtra } from './QuizBody'
import { QuizScanDialog } from './QuizScanDialog'

export function QuizDocView({ quizId }: { quizId: string }) {
  const t = useTranslations('app.docs')
  const router = useRouter()

  const { data, isLoading, isError, refetch } = useQuiz(quizId)
  const update = useUpdateQuiz()
  const del = useDeleteQuiz()
  const exportJob = useExportQuiz(quizId)
  const exportRunning = useExportDownload(exportJob)

  const { draft, setDraft } = useEntityDraft<QuizShape>(
    data as QuizShape | undefined,
    quizId,
  )
  const [selected, setSelected] = useState(0)
  const [scanOpen, setScanOpen] = useState(false)

  const pendingRef = useRef<Record<string, unknown>>({})
  const lastCommittedRef = useRef<QuizShape>({})
  const seededIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (data && seededIdRef.current !== quizId) {
      seededIdRef.current = quizId
      lastCommittedRef.current = data as QuizShape
      pendingRef.current = {}
    }
  }, [data, quizId])

  const commit = (patch: Record<string, unknown>) => {
    for (const key of Object.keys(patch)) {
      delete pendingRef.current[key]
    }
    lastCommittedRef.current = { ...lastCommittedRef.current, ...patch } as QuizShape
    update.mutate({ id: quizId, body: patch })
  }

  const flushRef = useRef<() => void>(() => {})
  flushRef.current = () => {
    if (Object.keys(pendingRef.current).length === 0) return
    const body = { ...pendingRef.current }
    pendingRef.current = {}
    update.mutate({ id: quizId, body })
  }

  useEffect(() => {
    return () => {
      flushRef.current()
    }
  }, [])

  const questions = draft.questions ?? []

  return (
    <>
      <DocFrame
        kind="quiz"
        loading={isLoading}
        error={isError}
        onRetry={() => void refetch()}
        title={draft.title ?? ''}
        onTitleChange={(value) => {
          setDraft((current) => ({ ...current, title: value }))
          if (value.trim()) pendingRef.current.title = value.trim()
          else delete pendingRef.current.title
        }}
        onTitleCommit={() => {
          const nextTitle = (draft.title ?? '').trim()
          const prevTitle = (lastCommittedRef.current.title ?? '').trim()
          delete pendingRef.current.title
          if (nextTitle && nextTitle !== prevTitle) commit({ title: nextTitle })
        }}
        saveState={saveStatusOf(update)}
        actions={
          <>
            <Button
              tone="quiet"
              size="sm"
              icon={<ScanLine size={15} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => setScanOpen(true)}
            >
              {t('quiz.scanPaperTitle')}
            </Button>
            <ExportMenu
              formats={['pdf', 'docx']}
              onExport={(format) => exportJob.exportAs({ format })}
              running={exportRunning}
            />
            <DocMoreMenu
              title={draft.title ?? ''}
              onDelete={() => {
                pendingRef.current = {}
                del.mutate(quizId, {
                  onSuccess: () => router.push(routes.library({ type: 'quiz' })),
                  onError: () => toast.error(t('deleteFailed')),
                })
              }}
            />
          </>
        }
        details={{
          subject: draft.subject,
          gradeLevel: draft.gradeLevel,
          language: draft.language,
          createdAt: draft.createdAt,
          updatedAt: draft.updatedAt,
          extra: (
            <QuizDetailsExtra
              questions={questions}
              onOpenScan={() => setScanOpen(true)}
            />
          ),
        }}
      >
        <QuizBody
          questions={questions}
          selected={selected}
          onSelect={setSelected}
          onEditQuestion={(index, patch) => {
            const next = questions.map((item, i) => (i === index ? { ...item, ...patch } : item))
            setDraft((current) => ({ ...current, questions: next }))
            pendingRef.current.questions = next
          }}
          onSaveQuestion={(index, patch) => {
            const next: QuizQuestionShape[] = questions.map((item, i) =>
              i === index ? { ...item, ...patch } : item,
            )
            setDraft((current) => ({ ...current, questions: next }))
            commit({ questions: next })
          }}
          onSaveAll={(next) => {
            setDraft((current) => ({ ...current, questions: next }))
            commit({ questions: next })
          }}
          onBlurSave={() => {
            commit({ questions })
          }}
        />
      </DocFrame>

      <QuizScanDialog quizId={quizId} open={scanOpen} onOpenChange={setScanOpen} />
    </>
  )
}
