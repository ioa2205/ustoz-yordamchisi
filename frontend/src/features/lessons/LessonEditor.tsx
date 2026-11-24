'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileText,
  Plus,
  Presentation,
  RefreshCw,
  Target,
  Trash2,
} from 'lucide-react'
import { ActionDock, Button, Plate, Textarea } from '@/components/ua'
import {
  EditorHead,
  EditorMoreMenu,
  EditorState,
  ExportMenu,
  InlineLines,
  saveStatusOf,
  useExportDownload,
} from '@/features/_shared/editor'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { lessonToText, pickLessonSnapshot } from '@/components/desk-shell/assistant/assistant-context'
import { useAssistantTarget } from '@/components/desk-shell/assistant/useAssistantTarget'
import { useDeleteLesson, useExportLesson, useLesson, useUpdateLesson } from './hooks'
import { LessonRefinePanel } from './LessonRefinePanel'
import { routes } from '@/lib/routes'

interface Activity {
  title?: string
  description?: string
  durationMinutes?: number | undefined
  [k: string]: unknown
}

interface LessonShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  topic?: string | null
  objectives?: string[]
  materials?: string[]
  activities?: Activity[]
  homework?: string | null
  boardPlan?: string | null
  imageUrl?: string | null
  tags?: string[]
}

/**
 * A lesson plan (concept 20): the objective, the stages with their minutes,
 * what's needed and the homework; beside them the board plan, reworking the
 * plan in words, and making the matching slides, worksheet or quiz. Every
 * field saves when it loses focus.
 */
export function LessonEditor({ lessonId }: { lessonId: string }) {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const { data, isLoading, isError, refetch } = useLesson(lessonId)
  const update = useUpdateLesson()
  const del = useDeleteLesson()
  const exportJob = useExportLesson(lessonId)
  const exportRunning = useExportDownload(exportJob)
  const [refineOpen, setRefineOpen] = useState(false)
  const [openStage, setOpenStage] = useState<number | null>(null)

  const lesson = (data ?? {}) as LessonShape
  // A working copy seeded once per lesson; refine results merge in explicitly.
  const { draft, setDraft, mergeDraft } = useEntityDraft<LessonShape>(data as LessonShape | undefined, lessonId)

  const commit = (patch: Partial<LessonShape>) => update.mutate({ id: lessonId, body: patch as Record<string, unknown> })

  useAssistantTarget(
    data
      ? {
          kind: 'lesson',
          id: lessonId,
          title: draft.title ?? '',
          text: lessonToText(draft),
        }
      : null,
    {
      onApplied: (proposed) => mergeDraft(proposed as Partial<LessonShape>),
      snapshot: () => pickLessonSnapshot(draft as Record<string, unknown>),
    },
  )

  if (isLoading) return <EditorState status="loading" base={routes.library({ type: 'lesson' })} onRetry={() => void refetch()} />
  if (isError) return <EditorState status="error" base={routes.library({ type: 'lesson' })} onRetry={() => void refetch()} />

  const activities = draft.activities ?? []
  const total = activities.reduce((sum, a) => sum + (typeof a.durationMinutes === 'number' ? a.durationMinutes : 0), 0)
  const setActivities = (next: Activity[]) => setDraft((current) => ({ ...current, activities: next }))
  const commitActivities = (next: Activity[]) => {
    setActivities(next)
    commit({ activities: next })
  }
  const editActivity = (index: number, patch: Partial<Activity>) =>
    setActivities(activities.map((a, i) => (i === index ? { ...a, ...patch } : a)))

  const topic = draft.topic ?? draft.title ?? ''
  const related = {
    topic: topic || undefined,
    subject: draft.subject || undefined,
    grade: draft.gradeLevel || undefined,
  }

  const tools = (
    <div className="ua-desk-tools">
      <ExportMenu formats={['pdf', 'docx']} onExport={(format) => exportJob.exportAs({ format })} running={exportRunning} />
      <EditorMoreMenu title={draft.title ?? ''} after={routes.library({ type: 'lesson' })} onDelete={(done) => del.mutate(lessonId, { onSuccess: done })} />
    </div>
  )

  return (
    <div className="ua-page">
      <EditorHead
        base={routes.library({ type: 'lesson' })}
        listLabel={t('title')}
        title={draft.title ?? ''}
        onTitleChange={(value) => setDraft((current) => ({ ...current, title: value }))}
        onTitleCommit={() => {
          if ((draft.title ?? '') !== (lesson.title ?? '')) commit({ title: draft.title ?? '' })
        }}
        meta={
          <span className="ua-meta">
            {draft.subject ? <span>{draft.subject}</span> : null}
            {draft.gradeLevel ? <span>{tc('gradeOption', { grade: draft.gradeLevel })}</span> : null}
            {total ? <span>{t('stagesTotal', { count: total })}</span> : null}
          </span>
        }
        status={saveStatusOf(update)}
        actions={tools}
      />

      <div className="ua-split">
        <div className="ua-stack">
          <section className="ua-card ua-in ua-objective" aria-labelledby="ls-obj">
            <div className="ua-card-head ua-card-head-icon">
              <Plate kind="accent" size="sm">
                <Target size={18} />
              </Plate>
              <h2 id="ls-obj" className="ua-card-title">
                {t('objectives')}
              </h2>
            </div>
            <InlineLines
              label={t('objectives')}
              value={draft.objectives ?? []}
              placeholder={t('objectivePlaceholder')}
              emptyLabel={t('objectivesEmpty')}
              onCommit={(next) => {
                setDraft((current) => ({ ...current, objectives: next }))
                commit({ objectives: next })
              }}
            />
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="ls-stages">
            <div className="ua-card-head">
              <div className="ua-card-head-icon">
                <Plate size="sm">
                  <Clock size={18} />
                </Plate>
                <h2 id="ls-stages" className="ua-card-title">
                  {t('stages')}
                  {total ? <span className="ua-card-title-note"> ({t('stagesTotal', { count: total })})</span> : null}
                </h2>
              </div>
              <Button
                size="sm"
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => {
                  commitActivities([...activities, { title: '', description: '', durationMinutes: 5 }])
                  setOpenStage(activities.length)
                }}
              >
                {t('addStage')}
              </Button>
            </div>
            {activities.length === 0 ? (
              <p className="ua-hint">{t('activitiesEmpty')}</p>
            ) : (
              <ol className="ua-stages">
                {activities.map((activity, index) => {
                  const open = openStage === index
                  return (
                    <li key={index} className="ua-stage ua-reveal-host" data-open={open ? '' : undefined}>
                      <span className="ua-stage-dot" aria-hidden="true" />
                      <label className="ua-stage-min">
                        <input
                          type="number"
                          min={0}
                          max={240}
                          inputMode="numeric"
                          value={activity.durationMinutes ?? ''}
                          aria-label={`${t('stageMinutes')}: ${activity.title || index + 1}`}
                          onChange={(event) =>
                            editActivity(index, {
                              durationMinutes: event.target.value === '' ? undefined : Number(event.target.value),
                            })
                          }
                          onBlur={() => commit({ activities })}
                        />
                        <span aria-hidden="true">{t('stageMinutesShort')}</span>
                      </label>
                      <div className="ua-stage-main">
                        <input
                          className="ua-inline-title ua-stage-title"
                          value={activity.title ?? ''}
                          placeholder={t('stageTitle')}
                          aria-label={t('stageTitle')}
                          onChange={(event) => editActivity(index, { title: event.target.value })}
                          onBlur={() => commit({ activities })}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur()
                          }}
                        />
                        {open ? (
                          <Textarea
                            value={activity.description ?? ''}
                            placeholder={t('stageDescription')}
                            aria-label={t('stageDescription')}
                            rows={3}
                            onChange={(event) => editActivity(index, { description: event.target.value })}
                            onBlur={() => commit({ activities })}
                          />
                        ) : activity.description ? (
                          <p className="ua-stage-desc">{activity.description}</p>
                        ) : null}
                      </div>
                      <div className="ua-stage-end">
                        <button
                          type="button"
                          className="ua-icon ua-stage-toggle"
                          aria-expanded={open}
                          aria-label={`${t('stageToggle')}: ${activity.title || index + 1}`}
                          onClick={() => setOpenStage(open ? null : index)}
                        >
                          <ChevronDown size={18} aria-hidden="true" />
                        </button>
                        <Button
                          tone="ghost"
                          size="sm"
                          iconOnly
                          className="ua-reveal"
                          aria-label={`${t('removeStage')}: ${activity.title || index + 1}`}
                          onClick={() => {
                            commitActivities(activities.filter((_, i) => i !== index))
                            setOpenStage(null)
                          }}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="ls-mat">
            <div className="ua-card-head">
              <h2 id="ls-mat" className="ua-card-title">
                {t('materials')}
              </h2>
            </div>
            <InlineLines
              label={t('materials')}
              value={draft.materials ?? []}
              placeholder={t('materialPlaceholder')}
              emptyLabel={t('materialsEmpty')}
              onCommit={(next) => {
                setDraft((current) => ({ ...current, materials: next }))
                commit({ materials: next })
              }}
            />
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="ls-hw">
            <div className="ua-card-head">
              <h2 id="ls-hw" className="ua-card-title">
                {t('homework')}
              </h2>
            </div>
            <Textarea
              value={draft.homework ?? ''}
              placeholder={t('homeworkEmpty')}
              aria-labelledby="ls-hw"
              rows={4}
              onChange={(event) => setDraft((current) => ({ ...current, homework: event.target.value }))}
              onBlur={() => {
                if ((draft.homework ?? '') !== (lesson.homework ?? '')) commit({ homework: draft.homework ?? null })
              }}
            />
          </section>
        </div>

        <div className="ua-stack">
          <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="ls-board">
            <div className="ua-card-head">
              <h2 id="ls-board" className="ua-card-title">
                {t('boardPlan')}
              </h2>
            </div>
            <Textarea
              value={draft.boardPlan ?? ''}
              placeholder={t('boardPlanEmpty')}
              aria-labelledby="ls-board"
              rows={6}
              onChange={(event) => setDraft((current) => ({ ...current, boardPlan: event.target.value }))}
              onBlur={() => {
                if ((draft.boardPlan ?? '') !== (lesson.boardPlan ?? '')) commit({ boardPlan: draft.boardPlan ?? null })
              }}
            />
            {lesson.imageUrl ? (
              <a href={lesson.imageUrl} target="_blank" rel="noopener" className="ua-board-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={lesson.imageUrl} alt={t('visualBoardTitle')} />
              </a>
            ) : null}
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="ls-refine">
            <div className="ua-card-head">
              <h2 id="ls-refine" className="ua-card-title">
                {t('refineTitle')}
              </h2>
            </div>
            <p className="ua-card-sub ua-card-sub-body">{t('refineBody')}</p>
            <div className="ua-form-actions" data-start="">
              <Button icon={<RefreshCw size={17} aria-hidden="true" />} onClick={() => setRefineOpen(true)}>
                {t('refineButton')}
              </Button>
            </div>
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="ls-related">
            <div className="ua-card-head">
              <h2 id="ls-related" className="ua-card-title">
                {t('relatedTitle')}
              </h2>
            </div>
            <ul className="ua-related">
              {[
                { href: routes.create({ kind: 'slides', ...related }), label: t('relatedPresentation'), kind: 'presentation' as const, Icon: Presentation },
                { href: routes.create({ kind: 'handout', ...related }), label: t('relatedWorksheet'), kind: 'resource' as const, Icon: FileText },
                { href: routes.create({ kind: 'quiz', ...related }), label: t('relatedQuiz'), kind: 'quiz' as const, Icon: ClipboardCheck },
              ].map(({ href, label, kind, Icon }) => (
                <li key={kind}>
                  <Link href={href}>
                    <Plate kind={kind} size="sm">
                      <Icon size={18} />
                    </Plate>
                    <span>{label}</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <ActionDock label={e('dockLabel')}>
        <Button icon={<RefreshCw size={17} aria-hidden="true" />} onClick={() => setRefineOpen(true)}>
          {t('refineButton')}
        </Button>
        <ExportMenu compact formats={['pdf', 'docx']} onExport={(format) => exportJob.exportAs({ format })} running={exportRunning} />
        <EditorMoreMenu side="top" title={draft.title ?? ''} after={routes.library({ type: 'lesson' })} onDelete={(done) => del.mutate(lessonId, { onSuccess: done })} />
      </ActionDock>

      <LessonRefinePanel
        lessonId={lessonId}
        open={refineOpen}
        onOpenChange={setRefineOpen}
        onApplied={(proposed) => mergeDraft(proposed as Partial<LessonShape>)}
      />
    </div>
  )
}
