'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, ChevronLeft, ChevronRight, CircleAlert, Plus, ScanLine, Trash2, X } from 'lucide-react'
import { ActionDock, Button, Empty, Field, Input, Segmented, Select, Textarea, cx } from '@/components/ua'
import { EditorHead, EditorMoreMenu, EditorState, saveStatusOf } from '@/features/_shared/editor'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useDeleteQuiz, useQuiz, useUpdateQuiz } from './hooks'
import { QuizScanModal } from './QuizScanModal'
import { routes } from '@/lib/routes'

const QUESTION_TYPES = ['MULTIPLE_CHOICE', 'SHORT_ANSWER', 'TRUE_FALSE', 'OPEN_ENDED'] as const
type QuestionType = (typeof QUESTION_TYPES)[number]
const LETTERS = 'ABCDEFGHIJ'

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

const answerText = (answer: QuizQuestion['answer']) =>
  Array.isArray(answer) ? answer.join(', ') : answer == null ? '' : String(answer)

/** Whether a question is ready to hand out: text, a correct answer, points. */
function checks(q: QuizQuestion) {
  const prompt = Boolean(q.prompt?.trim())
  const text = answerText(q.answer).trim()
  const answer =
    q.type === 'MULTIPLE_CHOICE'
      ? Boolean(text) && (q.choices ?? []).some((choice) => choice.trim() === text)
      : q.type === 'TRUE_FALSE'
        ? typeof q.answer === 'boolean' || text === 'true' || text === 'false'
        : q.type === 'OPEN_ENDED'
          ? true
          : Boolean(text)
  const points = (q.points ?? 1) > 0
  return { prompt, answer, points, ready: prompt && answer && points }
}

/**
 * A quiz (concept 29): the questions on the left, one question at a time in
 * the middle (prompt, type, choices with the correct one marked, points), and
 * a check on the right that says what is still missing.
 */
export function QuizEditor({ quizId }: { quizId: string }) {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const { data, isLoading, isError, refetch } = useQuiz(quizId)
  const update = useUpdateQuiz()
  const del = useDeleteQuiz()
  const quiz = (data ?? {}) as QuizShape
  const { draft, setDraft } = useEntityDraft<QuizShape>(data as QuizShape | undefined, quizId)
  const [scanOpen, setScanOpen] = useState(false)
  const [selected, setSelected] = useState(0)

  const commit = (patch: Partial<QuizShape>) => update.mutate({ id: quizId, body: patch as Record<string, unknown> })

  if (isLoading) return <EditorState status="loading" base={routes.library({ type: 'quiz' })} onRetry={() => void refetch()} />
  if (isError) return <EditorState status="error" base={routes.library({ type: 'quiz' })} onRetry={() => void refetch()} />

  const questions = draft.questions ?? []
  const index = Math.min(selected, Math.max(0, questions.length - 1))
  const q = questions[index]

  /** Edit in the draft only (typing); saved on blur. */
  const edit = (patch: Partial<QuizQuestion>) =>
    setDraft((now) => ({
      ...now,
      questions: (now.questions ?? []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }))
  /** Edit and save at once, from the new array itself (never a stale one). */
  const save = (patch: Partial<QuizQuestion>) => {
    const next = questions.map((item, i) => (i === index ? { ...item, ...patch } : item))
    setDraft((now) => ({ ...now, questions: next }))
    commit({ questions: next })
  }
  const saveAll = (next: QuizQuestion[]) => {
    setDraft((now) => ({ ...now, questions: next }))
    commit({ questions: next })
  }
  const addQuestion = () => {
    const next = [...questions, { prompt: '', type: 'MULTIPLE_CHOICE' as const, choices: ['', ''], points: 1 }]
    saveAll(next)
    setSelected(next.length - 1)
  }
  const blurSave = () => commit({ questions })

  const all = questions.map(checks)
  const totalPoints = questions.reduce((sum, item) => sum + (item.points ?? 1), 0)
  const typeLabel = (type: QuestionType) => t(`type${type}` as 'typeMULTIPLE_CHOICE')

  return (
    <div className="ua-page">
      <EditorHead
        base={routes.library({ type: 'quiz' })}
        listLabel={t('title')}
        title={draft.title ?? ''}
        onTitleChange={(value) => setDraft((now) => ({ ...now, title: value }))}
        onTitleCommit={() => {
          if ((draft.title ?? '') !== (quiz.title ?? '')) commit({ title: draft.title ?? '' })
        }}
        meta={
          <span className="ua-meta">
            {draft.subject ? <span>{draft.subject}</span> : null}
            {draft.gradeLevel ? <span>{tc('gradeOption', { grade: draft.gradeLevel })}</span> : null}
            <span>{t('questionCountValue', { count: questions.length })}</span>
          </span>
        }
        status={saveStatusOf(update)}
        actions={
          <div className="ua-desk-tools">
            <Button icon={<ScanLine size={17} aria-hidden="true" />} onClick={() => setScanOpen(true)}>
              {t('scanPaperTitle')}
            </Button>
            <EditorMoreMenu title={draft.title ?? ''} after={routes.library({ type: 'quiz' })} onDelete={(done) => del.mutate(quizId, { onSuccess: done })} />
          </div>
        }
      />

      {questions.length === 0 ? (
        <section className="ua-card ua-in">
          <Empty
            title={t('noQuestionsTitle')}
            action={
              <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={addQuestion}>
                {t('addQuestion')}
              </Button>
            }
          />
        </section>
      ) : (
        <div className="ua-quiz">
          <section className="ua-card ua-quiz-list ua-in" aria-labelledby="qz-list">
            <div className="ua-card-head">
              <h2 id="qz-list" className="ua-card-title">
                {t('questionsLabel')}
              </h2>
            </div>
            <ol>
              {questions.map((item, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className="ua-qitem"
                    aria-current={i === index ? 'true' : undefined}
                    onClick={() => {
                      setSelected(i)
                      document.getElementById('qz-editor')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                    }}
                  >
                    <span className="ua-qitem-no">{i + 1}</span>
                    <span className="ua-qitem-text">
                      <b>{item.prompt?.trim() || t('noPrompt')}</b>
                      <small>{t('questionMeta', { points: item.points ?? 1, type: typeLabel(item.type) })}</small>
                    </span>
                    {all[i]?.ready ? (
                      <Check size={17} className="ua-qitem-ok" aria-hidden="true" />
                    ) : (
                      <CircleAlert size={17} className="ua-qitem-todo" aria-label={t('needsWork')} />
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <Button block icon={<Plus size={17} aria-hidden="true" />} onClick={addQuestion}>
              {t('addQuestion')}
            </Button>
          </section>

          {q ? (
            <section id="qz-editor" className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="qz-current">
              <div className="ua-card-head">
                <h2 id="qz-current" className="ua-card-title">
                  {t('questionN', { index: index + 1 })}
                </h2>
                <Button
                  tone="ghost"
                  size="sm"
                  icon={<Trash2 size={16} aria-hidden="true" />}
                  onClick={() => {
                    saveAll(questions.filter((_, i) => i !== index))
                    setSelected(Math.max(0, index - 1))
                  }}
                >
                  {t('deleteQuestion')}
                </Button>
              </div>

              <div className="ua-form-grid" data-cols="2">
                <Field label={t('prompt')} className="ua-span-all">
                  <Textarea
                    value={q.prompt}
                    onChange={(event) => edit({ prompt: event.target.value })}
                    onBlur={blurSave}
                    rows={3}
                  />
                </Field>
                <Field label={t('questionType')}>
                  <Select
                    value={q.type}
                    onChange={(event) => {
                      const type = event.target.value as QuestionType
                      const patch: Partial<QuizQuestion> = { type }
                      if (type === 'MULTIPLE_CHOICE') patch.choices = q.choices?.length ? q.choices : ['', '']
                      if (type === 'TRUE_FALSE') patch.answer = typeof q.answer === 'boolean' ? q.answer : true
                      save(patch)
                    }}
                  >
                    {QUESTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {typeLabel(type)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('points')}>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    inputMode="numeric"
                    value={q.points ?? 1}
                    onChange={(event) => edit({ points: Number(event.target.value) || 0 })}
                    onBlur={blurSave}
                  />
                </Field>
              </div>

              {q.type === 'MULTIPLE_CHOICE' ? (
                <fieldset className="ua-choices-edit">
                  <legend className="ua-label">{t('choicesLabel')}</legend>
                  {(q.choices ?? []).map((choice, c) => {
                    const correct = Boolean(choice.trim()) && answerText(q.answer).trim() === choice.trim()
                    return (
                      <div key={c} className="ua-choice-row ua-reveal-host" data-correct={correct ? '' : undefined}>
                        <label className="ua-choice-mark">
                          <input
                            type="radio"
                            name={`q-${index}-correct`}
                            checked={correct}
                            onChange={() => save({ answer: choice })}
                            aria-label={t('correctChoice', { letter: LETTERS[c] ?? String(c + 1) })}
                          />
                          <span aria-hidden="true">{LETTERS[c] ?? c + 1}</span>
                        </label>
                        <input
                          className="ua-input"
                          value={choice}
                          placeholder={t('choicePlaceholder', { letter: LETTERS[c] ?? String(c + 1) })}
                          onChange={(event) => {
                            const choices = [...(q.choices ?? [])]
                            const was = choices[c] ?? ''
                            choices[c] = event.target.value
                            // Keep the mark on this choice while its text changes.
                            edit(correct || answerText(q.answer) === was ? { choices, answer: event.target.value } : { choices })
                          }}
                          onBlur={blurSave}
                        />
                        <Button
                          tone="ghost"
                          size="sm"
                          iconOnly
                          className="ua-reveal"
                          aria-label={`${t('removeChoice')} ${LETTERS[c] ?? c + 1}`}
                          onClick={() => save({ choices: (q.choices ?? []).filter((_, i) => i !== c), ...(correct ? { answer: '' } : {}) })}
                        >
                          <X size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    )
                  })}
                  <div>
                    <Button size="sm" tone="text" icon={<Plus size={16} aria-hidden="true" />} onClick={() => save({ choices: [...(q.choices ?? []), ''] })}>
                      {t('addChoice')}
                    </Button>
                  </div>
                </fieldset>
              ) : q.type === 'TRUE_FALSE' ? (
                <div className="ua-field ua-gap-top">
                  <span className="ua-label" aria-hidden="true">
                    {t('correctAnswer')}
                  </span>
                  <Segmented
                    label={t('correctAnswer')}
                    value={answerText(q.answer) === 'false' ? 'false' : 'true'}
                    onChange={(value) => save({ answer: value === 'true' })}
                    options={[
                      { value: 'true', label: t('answerTrue') },
                      { value: 'false', label: t('answerFalse') },
                    ]}
                  />
                </div>
              ) : (
                <Field label={t('answerText')} className="ua-gap-top">
                  <Input value={answerText(q.answer)} onChange={(event) => edit({ answer: event.target.value })} onBlur={blurSave} />
                </Field>
              )}

              <Field label={t('rationale')} className="ua-gap-top">
                <Input value={q.rationale ?? ''} onChange={(event) => edit({ rationale: event.target.value })} onBlur={blurSave} />
              </Field>

              <div className="ua-form-actions">
                <Button
                  icon={<ChevronLeft size={17} aria-hidden="true" />}
                  disabled={index === 0}
                  onClick={() => setSelected(index - 1)}
                >
                  {t('prev')}
                </Button>
                <Button disabled={index >= questions.length - 1} onClick={() => setSelected(index + 1)}>
                  {t('next')}
                  <ChevronRight size={17} aria-hidden="true" />
                </Button>
              </div>
            </section>
          ) : null}

          <div className="ua-stack">
            <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="qz-info">
              <div className="ua-card-head">
                <h2 id="qz-info" className="ua-card-title">
                  {t('infoTitle')}
                </h2>
              </div>
              <dl className="ua-facts ua-facts-stack">
                <div>
                  <dt>{t('totalQuestions')}</dt>
                  <dd>{questions.length}</dd>
                </div>
                <div>
                  <dt>{t('totalPoints')}</dt>
                  <dd>{totalPoints}</dd>
                </div>
              </dl>
            </section>
            <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="qz-check">
              <div className="ua-card-head">
                <h2 id="qz-check" className="ua-card-title">
                  {t('checkTitle')}
                </h2>
              </div>
              <ul className="ua-checks ua-checks-stack">
                {[
                  { ok: all.every((c) => c.prompt), label: t('checkPrompts') },
                  { ok: all.every((c) => c.answer), label: t('checkAnswers') },
                  { ok: all.every((c) => c.points), label: t('checkPoints') },
                ].map((row) => (
                  <li key={row.label} className={cx('ua-check')} data-ok={row.ok ? '' : undefined}>
                    <i aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </i>
                    {row.label}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      <ActionDock label={e('dockLabel')}>
        <Button icon={<Plus size={17} aria-hidden="true" />} onClick={addQuestion}>
          {t('addQuestion')}
        </Button>
        <Button iconOnly aria-label={t('scanPaperTitle')} onClick={() => setScanOpen(true)}>
          <ScanLine size={18} aria-hidden="true" />
        </Button>
        <EditorMoreMenu side="top" title={draft.title ?? ''} after={routes.library({ type: 'quiz' })} onDelete={(done) => del.mutate(quizId, { onSuccess: done })} />
      </ActionDock>

      <QuizScanModal quizId={quizId} open={scanOpen} onOpenChange={setScanOpen} />
    </div>
  )
}
