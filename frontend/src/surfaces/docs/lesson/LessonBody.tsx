'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, Clock, Plus, Target, Trash2 } from 'lucide-react'
import { Button, IconButton, Textarea } from '@/components/desk'
import { DocLines } from '../parts/DocLines'
import type { LessonActivityShape, LessonShape } from '../parts/doc-helpers'

export interface LessonBodyProps {
  draft: LessonShape
  onObjectivesCommit: (next: string[]) => void
  onActivitiesChange: (next: LessonActivityShape[]) => void
  onActivitiesBlur: () => void
  onActivitiesCommit: (next: LessonActivityShape[]) => void
  onHomeworkChange: (value: string) => void
  onHomeworkBlur: () => void
  onBoardPlanChange: (value: string) => void
  onBoardPlanBlur: () => void
  onMaterialsCommit: (next: string[]) => void
}

export function LessonBody({
  draft,
  onObjectivesCommit,
  onActivitiesChange,
  onActivitiesBlur,
  onActivitiesCommit,
  onHomeworkChange,
  onHomeworkBlur,
  onBoardPlanChange,
  onBoardPlanBlur,
  onMaterialsCommit,
}: LessonBodyProps) {
  const t = useTranslations('app.docs.lesson')
  const [openStage, setOpenStage] = useState<number | null>(null)

  const activities = draft.activities ?? []
  const totalMinutes = activities.reduce(
    (sum, item) => sum + (typeof item.durationMinutes === 'number' ? item.durationMinutes : 0),
    0,
  )

  const editActivity = (index: number, patch: Partial<LessonActivityShape>) => {
    onActivitiesChange(activities.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  return (
    <>
      <section className="yd-doc-sec" aria-labelledby="ls-obj">
        <div className="yd-doc-sec-head">
          <h2 id="ls-obj" className="yd-doc-sec-title">
            <Target size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('objectives')}</span>
          </h2>
        </div>
        <DocLines
          label={t('objectives')}
          value={draft.objectives ?? []}
          placeholder={t('objectivePlaceholder')}
          emptyLabel={t('objectivesEmpty')}
          onCommit={onObjectivesCommit}
        />
      </section>

      <section className="yd-doc-sec" aria-labelledby="ls-stages">
        <div className="yd-doc-sec-head">
          <h2 id="ls-stages" className="yd-doc-sec-title">
            <Clock size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('stages')}</span>
            {totalMinutes > 0 ? (
              <span className="yd-doc-sec-note">({t('stagesTotal', { count: totalMinutes })})</span>
            ) : null}
          </h2>
          <Button
            tone="quiet"
            size="sm"
            icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => {
              const next = [
                ...activities,
                { title: '', description: '', durationMinutes: 5, interaction: 'other' },
              ]
              onActivitiesCommit(next)
              setOpenStage(activities.length)
            }}
          >
            {t('addStage')}
          </Button>
        </div>

        {activities.length === 0 ? (
          <p className="yd-doc-hint">{t('activitiesEmpty')}</p>
        ) : (
          <ol className="yd-doc-stages">
            {activities.map((activity, index) => {
              const open = openStage === index
              return (
                <li
                  key={index}
                  className="yd-doc-stage-row"
                  data-open={open ? '' : undefined}
                >
                  <label className="yd-doc-min">
                    <input
                      type="number"
                      min={1}
                      max={240}
                      inputMode="numeric"
                      value={activity.durationMinutes ?? ''}
                      aria-label={`${t('stageMinutes')}: ${activity.title || index + 1}`}
                      onChange={(event) =>
                        editActivity(index, {
                          durationMinutes:
                            event.target.value === '' ? undefined : Number(event.target.value),
                        })
                      }
                      onBlur={onActivitiesBlur}
                    />
                    <span aria-hidden="true">{t('stageMinutesShort')}</span>
                  </label>

                  <div className="yd-doc-stage-main">
                    <input
                      className="yd-doc-stage-title"
                      value={activity.title ?? ''}
                      placeholder={t('stageTitle')}
                      aria-label={t('stageTitle')}
                      onChange={(event) => editActivity(index, { title: event.target.value })}
                      onBlur={onActivitiesBlur}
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
                        onBlur={onActivitiesBlur}
                      />
                    ) : activity.description ? (
                      <p className="yd-doc-stage-desc">{activity.description}</p>
                    ) : null}
                  </div>

                  <div className="yd-doc-stage-end">
                    <IconButton
                      size="sm"
                      label={`${t('stageToggle')}: ${activity.title || index + 1}`}
                      aria-expanded={open}
                      icon={<ChevronDown size={16} strokeWidth={1.75} className="yd-doc-chevron" />}
                      onClick={() => setOpenStage(open ? null : index)}
                    />
                    <IconButton
                      size="sm"
                      label={`${t('removeStage')}: ${activity.title || index + 1}`}
                      icon={<Trash2 size={15} strokeWidth={1.75} />}
                      onClick={() => {
                        onActivitiesCommit(activities.filter((_, i) => i !== index))
                        setOpenStage(null)
                      }}
                    />
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <section className="yd-doc-sec" aria-labelledby="ls-mat">
        <div className="yd-doc-sec-head">
          <h2 id="ls-mat" className="yd-doc-sec-title">
            {t('materials')}
          </h2>
        </div>
        <DocLines
          label={t('materials')}
          value={draft.materials ?? []}
          placeholder={t('materialPlaceholder')}
          emptyLabel={t('materialsEmpty')}
          onCommit={onMaterialsCommit}
        />
      </section>

      <section className="yd-doc-sec" aria-labelledby="ls-hw">
        <div className="yd-doc-sec-head">
          <h2 id="ls-hw" className="yd-doc-sec-title">
            {t('homework')}
          </h2>
        </div>
        <Textarea
          value={draft.homework ?? ''}
          placeholder={t('homeworkPlaceholder')}
          aria-labelledby="ls-hw"
          rows={4}
          onChange={(event) => onHomeworkChange(event.target.value)}
          onBlur={onHomeworkBlur}
        />
      </section>

      <section className="yd-doc-sec" aria-labelledby="ls-board">
        <div className="yd-doc-sec-head">
          <h2 id="ls-board" className="yd-doc-sec-title">
            {t('boardPlan')}
          </h2>
        </div>
        <Textarea
          value={draft.boardPlan ?? ''}
          placeholder={t('boardPlanPlaceholder')}
          aria-labelledby="ls-board"
          rows={5}
          onChange={(event) => onBoardPlanChange(event.target.value)}
          onBlur={onBoardPlanBlur}
        />
        {draft.imageUrl ? (
          <a href={draft.imageUrl} target="_blank" rel="noopener" className="yd-doc-board-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={draft.imageUrl} alt={t('visualBoardAlt')} />
          </a>
        ) : null}
      </section>
    </>
  )
}
