'use client'

import type { FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { Button, Chip, PageHead } from '@/components/desk'
import { routes, type DocKind } from '@/lib/routes'
import { CAN_DRAFT } from './capabilities'
import type { CreateErrors, CreateForm } from './create-request'
import { ClassPicker } from './parts/ClassPicker'
import { DraftingCard, type DraftingPhase } from './parts/DraftingCard'
import { KindOptions } from './parts/KindOptions'
import { KindTiles } from './parts/KindTiles'
import { LanguagePick } from './parts/LanguagePick'
import { NotesField } from './parts/NotesField'
import { PreviewCard } from './parts/PreviewCard'
import { TopicField } from './parts/TopicField'
import '@/styles/desk-create.css'

export function CreateContent({
  form,
  errors,
  classrooms,
  subjectOptions,
  topics,
  fromLessonTitle,
  phase,
  progress,
  jobStatus,
  generatedId,
  generatedTitle,
  submitting,
  onPatch,
  onClassroomChange,
  onSubmit,
  onRetry,
  onEditRequest,
  onResetDraft,
}: {
  form: CreateForm
  errors: CreateErrors
  classrooms: Classroom[]
  subjectOptions: string[]
  topics: string[]
  fromLessonTitle?: string | undefined
  phase: DraftingPhase
  progress?: number | undefined
  jobStatus?: 'queued' | 'active' | undefined
  generatedId?: string | null | undefined
  generatedTitle?: string | null | undefined
  submitting: boolean
  onPatch: <K extends keyof CreateForm>(key: K, value: CreateForm[K]) => void
  onClassroomChange: (classroomId: string | null) => void
  onSubmit: () => void
  onRetry: () => void
  onEditRequest: () => void
  onResetDraft: () => void
}) {
  const t = useTranslations('app.create')
  const tc = useTranslations('app.kit')

  const softByKind: Record<DocKind, string> = {
    lesson: t('softLesson'),
    slides: t('softSlides'),
    quiz: t('softQuiz'),
    handout: t('softHandout'),
  }

  const pickedClass = classrooms.find((c) => c.id === form.classroomId)
  const classroomName = pickedClass?.name
  const canDraft = CAN_DRAFT[form.kind]
  const busy = submitting || phase === 'drafting'

  const submitLabel = busy
    ? canDraft
      ? t('actions.drafting')
      : t('actions.creating')
    : form.kind === 'lesson'
      ? t('actions.draftLesson')
      : form.kind === 'slides'
        ? t('actions.createSlides')
        : form.kind === 'quiz'
          ? t('actions.createQuiz')
          : t('actions.createHandout')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!busy) onSubmit()
  }

  const metaSummary = [
    classroomName || t('preview.noClass'),
    form.subject.trim(),
    form.grade.trim() ? t('fields.gradeOption', { grade: form.grade.trim() }) : '',
    t('fields.durationValue', { count: form.durationMinutes }),
    t(`fields.languages.${form.language}`),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="yd-create">
      <PageHead
        size="compact"
        crumbs={[
          { label: t('crumbLibrary'), href: routes.library() },
          { label: t('crumbCreate') },
        ]}
        crumbsLabel={tc('breadcrumbs')}
        title={t('title')}
        soft={softByKind[form.kind]}
      />

      {form.eventId || fromLessonTitle ? (
        <div className="yd-create-context">
          {form.eventId ? (
            <Chip tone="sky">{t('context.forSlot')}</Chip>
          ) : null}
          {fromLessonTitle ? (
            <Chip tone="neutral">
              {t('context.matchingLesson', { title: fromLessonTitle })}
            </Chip>
          ) : null}
        </div>
      ) : null}

      <div className="yd-create-grid">
        <form id="yd-create-form" className="yd-card yd-create-form" onSubmit={handleSubmit} noValidate>
          <KindTiles
            value={form.kind}
            disabled={phase === 'drafting'}
            onChange={(kind) => onPatch('kind', kind)}
          />

          <ClassPicker
            classroomId={form.classroomId}
            classrooms={classrooms}
            subject={form.subject}
            grade={form.grade}
            subjectOptions={subjectOptions}
            errors={errors}
            requiredGrade={!form.classroomId || canDraft}
            onClassroomChange={onClassroomChange}
            onSubjectChange={(value) => onPatch('subject', value)}
            onGradeChange={(value) => onPatch('grade', value)}
          />

          <TopicField
            value={form.topic}
            topics={topics}
            error={errors.topic}
            onChange={(value) => onPatch('topic', value)}
          />

          <div className={form.kind === 'slides' || form.kind === 'quiz' ? 'yd-create-row-single' : 'yd-create-row'}>
            <KindOptions
              kind={form.kind}
              durationMinutes={form.durationMinutes}
              handoutKind={form.handoutKind}
              onDurationChange={(minutes) => onPatch('durationMinutes', minutes)}
              onHandoutKindChange={(handoutKind) => onPatch('handoutKind', handoutKind)}
            />
            <LanguagePick
              value={form.language}
              onChange={(language) => onPatch('language', language)}
            />
          </div>

          {canDraft ? (
            <NotesField
              value={form.notes}
              onChange={(notes) => onPatch('notes', notes)}
            />
          ) : null}

          <div className="yd-create-actions">
            <Button
              type="submit"
              size="lg"
              tone={canDraft ? 'assist' : 'primary'}
              loading={busy}
              disabled={busy}
            >
              {submitLabel}
            </Button>
          </div>
        </form>

        <div className="yd-create-side">
          {phase === 'idle' ? (
            <PreviewCard form={form} classroomName={classroomName} />
          ) : (
            <DraftingCard
              phase={phase}
              topic={form.topic.trim() || t('preview.untitled', { kind: tc(`kinds.${form.kind}`).toLowerCase() })}
              meta={metaSummary}
              progress={progress}
              jobStatus={jobStatus}
              generatedId={generatedId}
              generatedTitle={generatedTitle}
              matchingQuery={{
                ...(form.topic.trim() ? { topic: form.topic.trim() } : {}),
                ...(form.classroomId ? { classroomId: form.classroomId } : {}),
                ...(form.subject.trim() ? { subject: form.subject.trim() } : {}),
                ...(form.grade.trim() ? { grade: form.grade.trim() } : {}),
              }}
              onRetry={onRetry}
              onEdit={onEditRequest}
              onReset={onResetDraft}
            />
          )}
        </div>
      </div>
    </div>
  )
}
