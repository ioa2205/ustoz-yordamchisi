'use client'

import type { CSSProperties } from 'react'
import { useTranslations } from 'next-intl'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, Empty, Field, Input, Textarea, cx } from '@/components/desk'
import { SLIDE_THEMES, type SlideThemeId } from '@/features/presentations/themes'
import { splitSlideLines, type SlideShape } from '../parts/doc-helpers'

function DeskSlidePreview({
  slide,
  themeId,
  thumbnail = false,
}: {
  slide: SlideShape
  themeId: SlideThemeId
  thumbnail?: boolean | undefined
}) {
  const theme = SLIDE_THEMES[themeId] ?? SLIDE_THEMES.ocean
  const bullets = slide.bullets ?? []

  return (
    <div
      className={cx('yd-slide')}
      data-thumb={thumbnail ? '' : undefined}
      style={{ ...theme.vars } as CSSProperties}
    >
      {slide.title ? <h3 className="yd-slide-title">{slide.title}</h3> : null}
      <div className="yd-slide-body">
        {bullets.length > 0 ? (
          <ul>
            {(thumbnail ? bullets.slice(0, 4) : bullets).map((bullet, index) => (
              <li key={index}>{bullet}</li>
            ))}
          </ul>
        ) : slide.body ? (
          <p>{slide.body}</p>
        ) : null}
      </div>
      {slide.imageUrl && !thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="yd-slide-img" src={slide.imageUrl} alt="" />
      ) : null}
    </div>
  )
}

export interface SlidesBodyProps {
  presentationId: string
  slides: SlideShape[]
  selected: number
  onSelect: (index: number) => void
  themeId: SlideThemeId
  onEditSlide: (patch: Partial<SlideShape>, nextPendingSlides: SlideShape[]) => void
  onCommitSlides: (next: SlideShape[]) => void
  onBlurSlides: () => void
}

export function SlidesBody({
  presentationId,
  slides,
  selected,
  onSelect,
  themeId,
  onEditSlide,
  onCommitSlides,
  onBlurSlides,
}: SlidesBodyProps) {
  const t = useTranslations('app.docs.slides')

  const index = Math.min(selected, Math.max(0, slides.length - 1))
  const current = slides[index]

  const addSlide = () => {
    const next = [...slides, { title: '', bullets: [], notes: '' }]
    onCommitSlides(next)
    onSelect(next.length - 1)
  }

  const updateSlide = (patch: Partial<SlideShape>) => {
    const next = slides.map((slide, i) => (i === index ? { ...slide, ...patch } : slide))
    onEditSlide(patch, next)
  }

  if (slides.length === 0 || !current) {
    return (
      <Empty
        title={t('noSlidesTitle')}
        action={
          <Button
            tone="primary"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={addSlide}
          >
            {t('addSlideLong')}
          </Button>
        }
      />
    )
  }

  return (
    <>
      <section className="yd-doc-sec" aria-labelledby="slides-rail">
        <div className="yd-doc-sec-head">
          <h2 id="slides-rail" className="yd-doc-sec-title">
            <span>{t('slidesPanel')}</span>
            <span className="yd-doc-sec-note">({t('slideCount', { count: slides.length })})</span>
          </h2>
          <Button
            tone="quiet"
            size="sm"
            icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={addSlide}
          >
            {t('addSlide')}
          </Button>
        </div>

        <ol className="yd-slides-strip">
          {slides.map((slide, i) => (
            <li key={i}>
              <button
                type="button"
                className="yd-slide-thumb"
                aria-current={i === index ? 'true' : undefined}
                aria-label={`${t('slideLabel', { index: i + 1 })}${slide.title ? `: ${slide.title}` : ''}`}
                onClick={() => onSelect(i)}
              >
                <DeskSlidePreview slide={slide} themeId={themeId} thumbnail />
                <span className="yd-slide-thumb-meta">
                  <span>{i + 1}</span>
                  <span className="yd-slide-thumb-title">{slide.title || t('slideLabel', { index: i + 1 })}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="yd-slide-stage" aria-label={t('slideLabel', { index: index + 1 })}>
        <DeskSlidePreview slide={current} themeId={themeId} />
        <div className="yd-slide-bar">
          <span className="yd-doc-sec-note yd-num">
            {t('position', { index: index + 1, total: slides.length })}
          </span>
          <div className="yd-slide-bar-actions">
            <Button
              tone="ghost"
              size="sm"
              icon={<Copy size={15} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => {
                const next = [...slides]
                next.splice(index + 1, 0, { ...current })
                onCommitSlides(next)
                onSelect(index + 1)
              }}
            >
              {t('duplicateSlide')}
            </Button>
            <Button
              tone="ghost"
              size="sm"
              icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => {
                if (slides.length === 1) {
                  toast.error(t('lastSlide'))
                  return
                }
                onCommitSlides(slides.filter((_, i) => i !== index))
                onSelect(Math.max(0, index - 1))
              }}
            >
              {t('deleteSlide')}
            </Button>
          </div>
        </div>
      </section>

      <section className="yd-slide-fields">
        <Field label={t('slideTitle')}>
          <Input
            value={current.title ?? ''}
            maxLength={200}
            onChange={(event) => updateSlide({ title: event.target.value })}
            onBlur={onBlurSlides}
          />
        </Field>

        <Field label={t('slideBody')} hint={t('slideBodyHint')}>
          <Textarea
            key={`${presentationId}-${index}`}
            defaultValue={(current.bullets ?? []).join('\n')}
            rows={6}
            onChange={(event) => updateSlide({ bullets: splitSlideLines(event.target.value) })}
            onBlur={(event) => {
              const bullets = splitSlideLines(event.target.value)
              const next = slides.map((slide, i) => (i === index ? { ...slide, bullets } : slide))
              onCommitSlides(next)
            }}
          />
        </Field>

        <Field label={t('slideImage')} optional={t('optional')}>
          <Input
            value={current.imageUrl ?? ''}
            placeholder="https://…"
            inputMode="url"
            onChange={(event) => updateSlide({ imageUrl: event.target.value })}
            onBlur={onBlurSlides}
          />
        </Field>

        <Field label={t('slideNotes')} hint={t('slideNotesHint')}>
          <Textarea
            value={current.notes ?? ''}
            rows={4}
            onChange={(event) => updateSlide({ notes: event.target.value })}
            onBlur={onBlurSlides}
          />
        </Field>
      </section>
    </>
  )
}
