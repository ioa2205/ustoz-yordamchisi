'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, ChevronDown, Play, ScanLine, Sparkles } from 'lucide-react'
import { Button, LinkButton, Menu, MenuLink, type SaveStatus } from '@/components/desk'
import type { SlideThemeId } from '@/features/presentations/themes'
import { routes } from '@/lib/routes'
import { DocFrame } from '@/surfaces/docs/DocFrame'
import { DocMoreMenu } from '@/surfaces/docs/parts/DocMoreMenu'
import { ExportMenu } from '@/surfaces/docs/parts/ExportMenu'
import type {
  LessonShape,
  PresentationShape,
  QuizShape,
  ResourceShape,
} from '@/surfaces/docs/parts/doc-helpers'
import {
  FIXTURE_CLASSROOMS,
  FIXTURE_HANDOUT,
  FIXTURE_LESSON,
  FIXTURE_QUIZ,
  FIXTURE_SLIDES,
  type DocPreviewKind,
  type DocPreviewState,
} from '@/surfaces/docs/fixtures'
import { LessonBody } from '@/surfaces/docs/lesson/LessonBody'
import { SlidesBody } from '@/surfaces/docs/slides/SlidesBody'
import { SlideThemePicker } from '@/surfaces/docs/slides/SlidesDocView'
import { QuizBody, QuizDetailsExtra } from '@/surfaces/docs/quiz/QuizBody'
import { HandoutBody, HandoutDetailsExtra } from '@/surfaces/docs/handout/HandoutBody'

export function DocPreview({
  kind,
  state,
}: {
  kind: DocPreviewKind
  state: DocPreviewState
}) {
  const t = useTranslations('app.docs')

  const [lesson, setLesson] = useState<LessonShape>(() => ({
    ...FIXTURE_LESSON,
    reviewedAt: state === 'draft' ? null : FIXTURE_LESSON.reviewedAt,
  }))
  const [slidesDoc, setSlidesDoc] = useState<PresentationShape>(FIXTURE_SLIDES)
  const [slideIdx, setSlideIdx] = useState(0)
  const [themeId, setThemeId] = useState<SlideThemeId>('ocean')
  const [quiz, setQuiz] = useState<QuizShape>(FIXTURE_QUIZ)
  const [quizIdx, setQuizIdx] = useState(0)
  const [handout, setHandout] = useState<ResourceShape>(FIXTURE_HANDOUT)

  const saveState: SaveStatus = state === 'saving' ? 'saving' : 'idle'

  if (state === 'error') {
    return (
      <DocFrame
        kind={kind}
        error
        onRetry={() => {}}
        title=""
        onTitleChange={() => {}}
        onTitleCommit={() => {}}
        saveState="idle"
        details={{}}
      />
    )
  }

  if (kind === 'lesson') {
    const isDraft = lesson.reviewedAt === null
    return (
      <DocFrame
        kind="lesson"
        title={lesson.title ?? ''}
        onTitleChange={(value) => setLesson((prev) => ({ ...prev, title: value }))}
        onTitleCommit={() => {}}
        saveState={saveState}
        draftBadge={isDraft}
        actions={
          <>
            {isDraft ? (
              <Button
                tone="quiet"
                size="sm"
                icon={<Check size={15} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() =>
                  setLesson((prev) => ({ ...prev, reviewedAt: new Date().toISOString() }))
                }
              >
                {t('markReady')}
              </Button>
            ) : null}
            <LinkButton
              tone="quiet"
              size="sm"
              icon={<Play size={15} strokeWidth={1.75} aria-hidden="true" />}
              href={routes.live({ lesson: lesson.id ?? 'preview' })}
            >
              {t('teach')}
            </LinkButton>
            <Menu
              trigger={
                <Button
                  tone="quiet"
                  size="sm"
                  icon={<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />}
                  trailingIcon={<ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />}
                >
                  {t('makeMatching')}
                </Button>
              }
            >
              <MenuLink href={routes.create({ kind: 'slides' })}>{t('makeSlides')}</MenuLink>
              <MenuLink href={routes.create({ kind: 'quiz' })}>{t('makeQuiz')}</MenuLink>
              <MenuLink href={routes.create({ kind: 'handout' })}>{t('makeHandout')}</MenuLink>
            </Menu>
            <ExportMenu formats={['pdf', 'docx']} onExport={() => {}} running={false} />
            <DocMoreMenu
              title={lesson.title ?? ''}
              onDuplicate={() => {}}
              onDelete={() => {}}
            />
          </>
        }
        details={{
          classrooms: FIXTURE_CLASSROOMS,
          classroomId: lesson.classroomId ?? null,
          onClassroomChange: (classroomId) =>
            setLesson((prev) => ({ ...prev, classroomId })),
          subject: lesson.subject,
          gradeLevel: lesson.gradeLevel,
          durationMinutes: lesson.durationMinutes,
          language: lesson.language,
          createdAt: lesson.createdAt,
          updatedAt: lesson.updatedAt,
          onRefine: () => {},
        }}
      >
        <LessonBody
          draft={lesson}
          onObjectivesCommit={(objectives) => setLesson((prev) => ({ ...prev, objectives }))}
          onActivitiesChange={(activities) => setLesson((prev) => ({ ...prev, activities }))}
          onActivitiesBlur={() => {}}
          onActivitiesCommit={(activities) => setLesson((prev) => ({ ...prev, activities }))}
          onHomeworkChange={(homework) => setLesson((prev) => ({ ...prev, homework }))}
          onHomeworkBlur={() => {}}
          onBoardPlanChange={(boardPlan) => setLesson((prev) => ({ ...prev, boardPlan }))}
          onBoardPlanBlur={() => {}}
          onMaterialsCommit={(materials) => setLesson((prev) => ({ ...prev, materials }))}
        />
      </DocFrame>
    )
  }

  if (kind === 'slides') {
    return (
      <DocFrame
        kind="slides"
        title={slidesDoc.title ?? ''}
        onTitleChange={(value) => setSlidesDoc((prev) => ({ ...prev, title: value }))}
        onTitleCommit={() => {}}
        saveState={saveState}
        actions={
          <>
            <ExportMenu formats={['pptx', 'pdf']} onExport={() => {}} running={false} />
            <DocMoreMenu title={slidesDoc.title ?? ''} onDelete={() => {}} />
          </>
        }
        details={{
          subject: slidesDoc.subject,
          gradeLevel: slidesDoc.gradeLevel,
          language: slidesDoc.language,
          createdAt: slidesDoc.createdAt,
          updatedAt: slidesDoc.updatedAt,
          extra: <SlideThemePicker themeId={themeId} onSelect={setThemeId} />,
        }}
      >
        <SlidesBody
          presentationId={slidesDoc.id ?? 'preview-slides'}
          slides={slidesDoc.slides ?? []}
          selected={slideIdx}
          onSelect={setSlideIdx}
          themeId={themeId}
          onEditSlide={(_patch, nextSlides) =>
            setSlidesDoc((prev) => ({ ...prev, slides: nextSlides }))
          }
          onCommitSlides={(slides) => setSlidesDoc((prev) => ({ ...prev, slides }))}
          onBlurSlides={() => {}}
        />
      </DocFrame>
    )
  }

  if (kind === 'quiz') {
    const questions = quiz.questions ?? []
    return (
      <DocFrame
        kind="quiz"
        title={quiz.title ?? ''}
        onTitleChange={(value) => setQuiz((prev) => ({ ...prev, title: value }))}
        onTitleCommit={() => {}}
        saveState={saveState}
        actions={
          <>
            <Button
              tone="quiet"
              size="sm"
              icon={<ScanLine size={15} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => {}}
            >
              {t('quiz.scanPaperTitle')}
            </Button>
            <ExportMenu formats={['pdf', 'docx']} onExport={() => {}} running={false} />
            <DocMoreMenu title={quiz.title ?? ''} onDelete={() => {}} />
          </>
        }
        details={{
          subject: quiz.subject,
          gradeLevel: quiz.gradeLevel,
          language: quiz.language,
          createdAt: quiz.createdAt,
          updatedAt: quiz.updatedAt,
          extra: <QuizDetailsExtra questions={questions} onOpenScan={() => {}} />,
        }}
      >
        <QuizBody
          questions={questions}
          selected={quizIdx}
          onSelect={setQuizIdx}
          onEditQuestion={(index, patch) =>
            setQuiz((prev) => ({
              ...prev,
              questions: (prev.questions ?? []).map((item, i) =>
                i === index ? { ...item, ...patch } : item,
              ),
            }))
          }
          onSaveQuestion={(index, patch) =>
            setQuiz((prev) => ({
              ...prev,
              questions: (prev.questions ?? []).map((item, i) =>
                i === index ? { ...item, ...patch } : item,
              ),
            }))
          }
          onSaveAll={(next) => setQuiz((prev) => ({ ...prev, questions: next }))}
          onBlurSave={() => {}}
        />
      </DocFrame>
    )
  }

  return (
    <DocFrame
      kind="handout"
      title={handout.title ?? ''}
      onTitleChange={(value) => setHandout((prev) => ({ ...prev, title: value }))}
      onTitleCommit={() => {}}
      saveState={saveState}
      actions={
        <>
          <ExportMenu formats={['pdf', 'docx']} onExport={() => {}} running={false} />
          <DocMoreMenu title={handout.title ?? ''} onDelete={() => {}} />
        </>
      }
      details={{
        subject: handout.subject,
        gradeLevel: handout.gradeLevel,
        language: handout.language,
        createdAt: handout.createdAt,
        updatedAt: handout.updatedAt,
        extra: (
          <HandoutDetailsExtra
            kind={handout.content?.kind}
            onExport={() => {}}
            exportRunning={false}
          />
        ),
      }}
    >
      <HandoutBody
        draft={handout}
        onBodyChange={(body) =>
          setHandout((prev) => ({
            ...prev,
            content: { ...(prev.content ?? { kind: 'WORKSHEET', body: '' }), body },
          }))
        }
        onBodyBlur={() => {}}
        onAnswerKeyChange={(answerKey) =>
          setHandout((prev) => ({
            ...prev,
            content: { ...(prev.content ?? { kind: 'WORKSHEET', body: '' }), answerKey },
          }))
        }
        onAnswerKeyBlur={() => {}}
        onTagsCommit={(tags) => setHandout((prev) => ({ ...prev, tags }))}
      />
    </DocFrame>
  )
}
