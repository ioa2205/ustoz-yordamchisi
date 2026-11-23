'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { toast } from '@app/ui'
import { ActionDock, Button, Empty, Field, Input, Textarea } from '@/components/ua'
import {
  EditorHead,
  EditorMoreMenu,
  EditorState,
  ExportMenu,
  saveStatusOf,
  useExportDownload,
} from '@/features/_shared/editor'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useDeletePresentation, useExportPresentation, usePresentation, useUpdatePresentation } from './hooks'
import { SlidePreview, type SlideShape } from './SlidePreview'
import { SLIDE_THEME_IDS, SLIDE_THEMES, type SlideThemeId } from './themes'
import { routes } from '@/lib/routes'

interface PresentationShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  slides?: SlideShape[]
  themeId?: SlideThemeId
  tags?: string[]
}

const EMPTY_SLIDE: SlideShape = { title: '', bullets: [], notes: '' }

const splitLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

/**
 * A presentation (concept 28): the slides down the side, the chosen slide on
 * a stage with its fields below, and the design and speaker notes beside it.
 */
export function PresentationEditor({ presentationId }: { presentationId: string }) {
  const t = useTranslations('content.presentations')
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const common = useTranslations('common')
  const { data, isLoading, isError, refetch } = usePresentation(presentationId)
  const update = useUpdatePresentation()
  const del = useDeletePresentation()
  const exportJob = useExportPresentation(presentationId)
  const exportRunning = useExportDownload(exportJob)
  const presentation = (data ?? {}) as PresentationShape
  const { draft, setDraft } = useEntityDraft<PresentationShape>(data as PresentationShape | undefined, presentationId)
  const [selected, setSelected] = useState(0)

  const slides = useMemo(() => draft.slides ?? [], [draft.slides])
  const themeId: SlideThemeId = draft.themeId ?? 'ocean'
  const current = slides[selected]

  const commit = (patch: Partial<PresentationShape>) =>
    update.mutate({ id: presentationId, body: patch as Record<string, unknown> })

  if (isLoading) return <EditorState status="loading" base={routes.library({ type: 'slides' })} onRetry={() => void refetch()} />
  if (isError) return <EditorState status="error" base={routes.library({ type: 'slides' })} onRetry={() => void refetch()} />

  const editSlide = (patch: Partial<SlideShape>) =>
    setDraft((draftNow) => ({
      ...draftNow,
      slides: (draftNow.slides ?? []).map((slide, index) => (index === selected ? { ...slide, ...patch } : slide)),
    }))
  const commitSlides = (next: SlideShape[]) => {
    setDraft((draftNow) => ({ ...draftNow, slides: next }))
    commit({ slides: next })
  }
  const addSlide = () => {
    const next = [...slides, { ...EMPTY_SLIDE }]
    commitSlides(next)
    setSelected(next.length - 1)
  }
  const exportAs = (format: 'pdf' | 'pptx') => exportJob.exportAs({ format })

  return (
    <div className="ua-page">
      <EditorHead
        base={routes.library({ type: 'slides' })}
        listLabel={t('title')}
        title={draft.title ?? ''}
        onTitleChange={(value) => setDraft((draftNow) => ({ ...draftNow, title: value }))}
        onTitleCommit={() => {
          if ((draft.title ?? '') !== (presentation.title ?? '')) commit({ title: draft.title ?? '' })
        }}
        meta={
          <span className="ua-meta">
            {draft.subject ? <span>{draft.subject}</span> : null}
            {draft.gradeLevel ? <span>{tc('gradeOption', { grade: draft.gradeLevel })}</span> : null}
            <span>{t('slideCountValue', { count: slides.length })}</span>
          </span>
        }
        status={saveStatusOf(update)}
        actions={
          <div className="ua-desk-tools">
            <ExportMenu formats={['pptx', 'pdf']} onExport={exportAs} running={exportRunning} />
            <EditorMoreMenu
              title={draft.title ?? ''}
              after={routes.library({ type: 'slides' })}
              onDelete={(done) => del.mutate(presentationId, { onSuccess: done })}
            />
          </div>
        }
      />

      <div className="ua-deck">
        <section className="ua-card ua-deck-rail ua-in" aria-labelledby="deck-rail">
          <div className="ua-card-head">
            <h2 id="deck-rail" className="ua-card-title">
              {t('slidesPanelLabel')}
            </h2>
            <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={addSlide}>
              {t('addSlide')}
            </Button>
          </div>
          <ol className="ua-thumbs">
            {slides.map((slide, index) => (
              <li key={index}>
                <button
                  type="button"
                  className="ua-thumb"
                  aria-current={index === selected ? 'true' : undefined}
                  aria-label={`${t('slideLabel', { index: index + 1 })}${slide.title ? `: ${slide.title}` : ''}`}
                  onClick={() => setSelected(index)}
                >
                  <span className="ua-thumb-no" aria-hidden="true">
                    {index + 1}
                  </span>
                  <SlidePreview slide={slide} themeId={themeId} thumbnail />
                </button>
              </li>
            ))}
          </ol>
        </section>

        <div className="ua-stack ua-deck-main">
          {current ? (
            <>
              <section className="ua-card ua-stage-card ua-in" aria-label={t('slideLabel', { index: selected + 1 })}>
                <div className="ua-stage-canvas">
                  <SlidePreview slide={current} themeId={themeId} />
                </div>
                <div className="ua-stage-bar">
                  <span className="ua-muted">{t('position', { index: selected + 1, total: slides.length })}</span>
                  <div className="ua-toolbar-end">
                    <Button
                      size="sm"
                      tone="ghost"
                      icon={<Copy size={16} aria-hidden="true" />}
                      onClick={() => {
                        const next = [...slides]
                        next.splice(selected + 1, 0, { ...current })
                        commitSlides(next)
                        setSelected(selected + 1)
                      }}
                    >
                      {t('duplicateSlide')}
                    </Button>
                    <Button
                      size="sm"
                      tone="ghost"
                      icon={<Trash2 size={16} aria-hidden="true" />}
                      onClick={() => {
                        if (slides.length === 1) {
                          toast.error(t('lastSlide'))
                          return
                        }
                        commitSlides(slides.filter((_, index) => index !== selected))
                        setSelected(Math.max(0, selected - 1))
                      }}
                    >
                      {t('deleteSlide')}
                    </Button>
                  </div>
                </div>
              </section>

              <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }}>
                <div className="ua-form-grid">
                  <Field label={t('slideTitle')}>
                    <Input
                      value={current.title ?? ''}
                      onChange={(event) => editSlide({ title: event.target.value })}
                      onBlur={() => commit({ slides })}
                      maxLength={200}
                    />
                  </Field>
                  <Field label={t('slideBody')} hint={t('slideBodyHint')}>
                    {/* Uncontrolled, so Enter makes a new line: the text is kept
                        as typed and split into points only for the preview and
                        on save. */}
                    <Textarea
                      key={`${presentationId}-${selected}`}
                      defaultValue={(current.bullets ?? []).join('\n')}
                      rows={6}
                      onChange={(event) => editSlide({ bullets: splitLines(event.target.value) })}
                      onBlur={(event) => {
                        const bullets = splitLines(event.target.value)
                        commitSlides(slides.map((slide, index) => (index === selected ? { ...slide, bullets } : slide)))
                      }}
                    />
                  </Field>
                  <Field label={t('slideImage')} optional={common('optional')}>
                    <Input
                      value={current.imageUrl ?? ''}
                      onChange={(event) => editSlide({ imageUrl: event.target.value })}
                      onBlur={() => commit({ slides })}
                      placeholder="https://…"
                      inputMode="url"
                    />
                  </Field>
                </div>
              </section>
            </>
          ) : (
            <section className="ua-card ua-in">
              <Empty
                title={t('noSlidesTitle')}
                action={
                  <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={addSlide}>
                    {t('addSlideLong')}
                  </Button>
                }
              />
            </section>
          )}
        </div>

        <div className="ua-stack ua-deck-side">
          <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="deck-design">
            <div className="ua-card-head">
              <h2 id="deck-design" className="ua-card-title">
                {t('designTitle')}
              </h2>
            </div>
            <div className="ua-themes" role="radiogroup" aria-labelledby="deck-design">
              {SLIDE_THEME_IDS.map((id) => {
                const vars = SLIDE_THEMES[id].vars
                const name = t(`theme${id.charAt(0).toUpperCase()}${id.slice(1)}` as 'themeOcean')
                return (
                  <label key={id} className="ua-theme" title={name}>
                    <input
                      type="radio"
                      name="slide-theme"
                      className="sr-only"
                      checked={themeId === id}
                      onChange={() => {
                        setDraft((draftNow) => ({ ...draftNow, themeId: id }))
                        commit({ themeId: id })
                      }}
                    />
                    <span className="ua-theme-swatch" style={{ background: vars['--slide-bg'] }} aria-hidden="true">
                      <i style={{ background: vars['--slide-accent'] }} />
                      <s style={{ background: vars['--slide-muted'] }} />
                    </span>
                    <span className="ua-theme-name">{name}</span>
                  </label>
                )
              })}
            </div>
          </section>

          {current ? (
            <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="deck-notes">
              <div className="ua-card-head">
                <div>
                  <h2 id="deck-notes" className="ua-card-title">
                    {t('slideNotes')}
                  </h2>
                  <p className="ua-card-sub">{t('slideNotesHint')}</p>
                </div>
              </div>
              <Textarea
                value={current.notes ?? ''}
                onChange={(event) => editSlide({ notes: event.target.value })}
                onBlur={() => commit({ slides })}
                aria-labelledby="deck-notes"
                rows={7}
              />
            </section>
          ) : null}
        </div>
      </div>

      <ActionDock label={e('dockLabel')}>
        <Button icon={<Plus size={17} aria-hidden="true" />} onClick={addSlide}>
          {t('addSlideLong')}
        </Button>
        <ExportMenu compact formats={['pptx', 'pdf']} onExport={exportAs} running={exportRunning} />
        <EditorMoreMenu
          side="top"
          title={draft.title ?? ''}
          after={routes.library({ type: 'slides' })}
          onDelete={(done) => del.mutate(presentationId, { onSuccess: done })}
        />
      </ActionDock>
    </div>
  )
}
