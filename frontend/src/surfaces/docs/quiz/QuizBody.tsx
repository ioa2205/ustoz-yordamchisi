'use client'

import { useTranslations } from 'next-intl'
import { Check, ChevronLeft, ChevronRight, CircleAlert, Plus, Trash2, X } from 'lucide-react'
import {
  Button,
  Empty,
  Field,
  IconButton,
  Input,
  Segmented,
  Select,
  Textarea,
} from '@/components/desk'
import {
  QUESTION_TYPES,
  QUIZ_LETTERS,
  answerText,
  checkQuizQuestion,
  type QuestionType,
  type QuizQuestionShape,
} from '../parts/doc-helpers'

export function QuizDetailsExtra({
  questions,
  onOpenScan,
}: {
  questions: QuizQuestionShape[]
  onOpenScan?: (() => void) | undefined
}) {
  const t = useTranslations('app.docs.quiz')
  const all = questions.map(checkQuizQuestion)
  const totalPoints = questions.reduce((sum, item) => sum + (item.points ?? 1), 0)

  return (
    <>
      <div className="yd-doc-details-block">
        <p className="yd-doc-details-head">{t('infoTitle')}</p>
        <dl className="yd-doc-meta">
          <div className="yd-doc-meta-row">
            <dt>{t('totalQuestions')}</dt>
            <dd className="yd-num">{questions.length}</dd>
          </div>
          <div className="yd-doc-meta-row">
            <dt>{t('totalPoints')}</dt>
            <dd className="yd-num">{totalPoints}</dd>
          </div>
        </dl>
      </div>

      <div className="yd-doc-details-block">
        <p className="yd-doc-details-head">{t('checkTitle')}</p>
        <ul className="yd-quiz-checks">
          {[
            { ok: all.every((c) => c.prompt), label: t('checkPrompts') },
            { ok: all.every((c) => c.answer), label: t('checkAnswers') },
            { ok: all.every((c) => c.points), label: t('checkPoints') },
          ].map((row) => (
            <li key={row.label} className="yd-quiz-check" data-ok={row.ok ? '' : undefined}>
              <span className="yd-quiz-check-dot" aria-hidden="true">
                <Check size={11} strokeWidth={2.5} />
              </span>
              <span>{row.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {onOpenScan ? (
        <div className="yd-doc-details-block">
          <Button tone="quiet" block onClick={onOpenScan}>
            {t('scanPaperTitle')}
          </Button>
        </div>
      ) : null}
    </>
  )
}

export interface QuizBodyProps {
  questions: QuizQuestionShape[]
  selected: number
  onSelect: (index: number) => void
  onEditQuestion: (index: number, patch: Partial<QuizQuestionShape>) => void
  onSaveQuestion: (index: number, patch: Partial<QuizQuestionShape>) => void
  onSaveAll: (next: QuizQuestionShape[]) => void
  onBlurSave: () => void
}

export function QuizBody({
  questions,
  selected,
  onSelect,
  onEditQuestion,
  onSaveQuestion,
  onSaveAll,
  onBlurSave,
}: QuizBodyProps) {
  const t = useTranslations('app.docs.quiz')

  const index = Math.min(selected, Math.max(0, questions.length - 1))
  const q = questions[index]
  const all = questions.map(checkQuizQuestion)
  const typeLabel = (type: QuestionType) => t(`types.${type}`)

  const addQuestion = () => {
    const next: QuizQuestionShape[] = [
      ...questions,
      { prompt: '', type: 'MULTIPLE_CHOICE', choices: ['', ''], points: 1 },
    ]
    onSaveAll(next)
    onSelect(next.length - 1)
  }

  if (questions.length === 0 || !q) {
    return (
      <Empty
        title={t('noQuestionsTitle')}
        action={
          <Button
            tone="primary"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={addQuestion}
          >
            {t('addQuestion')}
          </Button>
        }
      />
    )
  }

  return (
    <>
      <section className="yd-doc-sec" aria-labelledby="qz-list">
        <div className="yd-doc-sec-head">
          <h2 id="qz-list" className="yd-doc-sec-title">
            <span>{t('questionsLabel')}</span>
            <span className="yd-doc-sec-note">({t('questionCount', { count: questions.length })})</span>
          </h2>
          <Button
            tone="quiet"
            size="sm"
            icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={addQuestion}
          >
            {t('addQuestion')}
          </Button>
        </div>

        <ol className="yd-quiz-pills">
          {questions.map((item, i) => {
            const ready = all[i]?.ready
            return (
              <li key={i}>
                <button
                  type="button"
                  className="yd-quiz-pill"
                  aria-current={i === index ? 'true' : undefined}
                  aria-label={`${t('questionN', { index: i + 1 })}: ${item.prompt?.trim() || t('noPrompt')}`}
                  onClick={() => onSelect(i)}
                >
                  <span className="yd-quiz-pill-no">{i + 1}</span>
                  <span className="yd-quiz-pill-text">{item.prompt?.trim() || t('noPrompt')}</span>
                  {ready ? (
                    <Check size={15} strokeWidth={2} className="yd-quiz-ok" aria-hidden="true" />
                  ) : (
                    <CircleAlert
                      size={15}
                      strokeWidth={1.75}
                      className="yd-quiz-todo"
                      aria-label={t('needsWork')}
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      <section id="qz-editor" className="yd-quiz-editor" aria-labelledby="qz-current">
        <div className="yd-doc-sec-head">
          <div>
            <h2 id="qz-current" className="yd-doc-sec-title">
              {t('questionN', { index: index + 1 })}
            </h2>
            <p className="yd-doc-hint">
              {t('questionMeta', { points: q.points ?? 1, type: typeLabel(q.type) })}
            </p>
          </div>
          <Button
            tone="ghost"
            size="sm"
            icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => {
              onSaveAll(questions.filter((_, i) => i !== index))
              onSelect(Math.max(0, index - 1))
            }}
          >
            {t('deleteQuestion')}
          </Button>
        </div>

        <Field label={t('prompt')}>
          <Textarea
            value={q.prompt}
            rows={3}
            onChange={(event) => onEditQuestion(index, { prompt: event.target.value })}
            onBlur={onBlurSave}
          />
        </Field>

        <div className="yd-quiz-grid">
          <Field label={t('questionType')}>
            <Select
              value={q.type}
              onChange={(event) => {
                const type = event.target.value as QuestionType
                const patch: Partial<QuizQuestionShape> = { type }
                if (type === 'MULTIPLE_CHOICE') {
                  patch.choices = q.choices?.length ? q.choices : ['', '']
                }
                if (type === 'TRUE_FALSE') {
                  patch.answer = typeof q.answer === 'boolean' ? q.answer : true
                }
                onSaveQuestion(index, patch)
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
              onChange={(event) =>
                onEditQuestion(index, { points: Number(event.target.value) || 0 })
              }
              onBlur={onBlurSave}
            />
          </Field>
        </div>

        {q.type === 'MULTIPLE_CHOICE' ? (
          <fieldset className="yd-quiz-choices">
            <legend>{t('choicesLabel')}</legend>
            {(q.choices ?? []).map((choice, c) => {
              const correct =
                Boolean(choice.trim()) && answerText(q.answer).trim() === choice.trim()
              const letter = QUIZ_LETTERS[c] ?? String(c + 1)
              return (
                <div
                  key={c}
                  className="yd-choice-row"
                  data-correct={correct ? '' : undefined}
                >
                  <label className="yd-choice-mark">
                    <input
                      type="radio"
                      name={`q-${index}-correct`}
                      checked={correct}
                      onChange={() => onSaveQuestion(index, { answer: choice })}
                      aria-label={t('correctChoice', { letter })}
                    />
                    <span aria-hidden="true">{letter}</span>
                  </label>
                  <input
                    className="yd-input"
                    value={choice}
                    placeholder={t('choicePlaceholder', { letter })}
                    aria-label={t('choicePlaceholder', { letter })}
                    onChange={(event) => {
                      const choices = [...(q.choices ?? [])]
                      const was = choices[c] ?? ''
                      choices[c] = event.target.value
                      onEditQuestion(
                        index,
                        correct || answerText(q.answer) === was
                          ? { choices, answer: event.target.value }
                          : { choices },
                      )
                    }}
                    onBlur={onBlurSave}
                  />
                  <IconButton
                    size="sm"
                    label={`${t('removeChoice')} ${letter}`}
                    icon={<X size={15} strokeWidth={1.75} />}
                    onClick={() =>
                      onSaveQuestion(index, {
                        choices: (q.choices ?? []).filter((_, i) => i !== c),
                        ...(correct ? { answer: '' } : {}),
                      })
                    }
                  />
                </div>
              )
            })}
            <div>
              <Button
                tone="text"
                size="sm"
                icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() =>
                  onSaveQuestion(index, { choices: [...(q.choices ?? []), ''] })
                }
              >
                {t('addChoice')}
              </Button>
            </div>
          </fieldset>
        ) : q.type === 'TRUE_FALSE' ? (
          <div className="yd-field">
            <span className="yd-label">{t('correctAnswer')}</span>
            <Segmented
              label={t('correctAnswer')}
              value={answerText(q.answer) === 'false' ? 'false' : 'true'}
              onChange={(value) => onSaveQuestion(index, { answer: value === 'true' })}
              options={[
                { value: 'true', label: t('answerTrue') },
                { value: 'false', label: t('answerFalse') },
              ]}
            />
          </div>
        ) : (
          <Field label={t('answerText')}>
            <Input
              value={answerText(q.answer)}
              onChange={(event) => onEditQuestion(index, { answer: event.target.value })}
              onBlur={onBlurSave}
            />
          </Field>
        )}

        <Field label={t('rationale')}>
          <Input
            value={q.rationale ?? ''}
            onChange={(event) => onEditQuestion(index, { rationale: event.target.value })}
            onBlur={onBlurSave}
          />
        </Field>

        <div className="yd-quiz-nav">
          <Button
            tone="quiet"
            size="sm"
            icon={<ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />}
            disabled={index === 0}
            onClick={() => onSelect(index - 1)}
          >
            {t('prev')}
          </Button>
          <Button
            tone="quiet"
            size="sm"
            trailingIcon={<ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />}
            disabled={index >= questions.length - 1}
            onClick={() => onSelect(index + 1)}
          >
            {t('next')}
          </Button>
        </div>
      </section>
    </>
  )
}
