'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useExportDownload } from '@/features/_shared/useExportDownload'
import {
  useDeletePresentation,
  useExportPresentation,
  usePresentation,
  useUpdatePresentation,
} from '@/features/presentations/hooks'
import { SLIDE_THEME_IDS, SLIDE_THEMES, type SlideThemeId } from '@/features/presentations/themes'
import { routes } from '@/lib/routes'
import { DocFrame } from '../DocFrame'
import { DocMoreMenu } from '../parts/DocMoreMenu'
import { ExportMenu } from '../parts/ExportMenu'
import { saveStatusOf, type PresentationShape } from '../parts/doc-helpers'
import { SlidesBody } from './SlidesBody'

const THEME_KEY: Record<SlideThemeId, `themes.${SlideThemeId}`> = {
  ocean: 'themes.ocean',
  forest: 'themes.forest',
  sunset: 'themes.sunset',
  midnight: 'themes.midnight',
  sakura: 'themes.sakura',
  citrus: 'themes.citrus',
  graphite: 'themes.graphite',
  rose: 'themes.rose',
}

export function SlideThemePicker({
  themeId,
  onSelect,
}: {
  themeId: SlideThemeId
  onSelect: (id: SlideThemeId) => void
}) {
  const t = useTranslations('app.docs.slides')

  return (
    <div className="yd-doc-details-block">
      <p id="desk-slide-theme" className="yd-doc-details-head">
        {t('designTitle')}
      </p>
      <div className="yd-themes" role="radiogroup" aria-labelledby="desk-slide-theme">
        {SLIDE_THEME_IDS.map((id) => {
          const vars = SLIDE_THEMES[id].vars
          const name = t(THEME_KEY[id])
          const active = themeId === id
          return (
            <label
              key={id}
              className="yd-theme"
              title={name}
              data-active={active ? '' : undefined}
            >
              <input
                type="radio"
                name="desk-slide-theme"
                className="yd-sr"
                checked={active}
                onChange={() => onSelect(id)}
              />
              <span
                className="yd-theme-swatch"
                style={{ background: vars['--slide-bg'] }}
                aria-hidden="true"
              >
                <i style={{ background: vars['--slide-accent'] }} />
                <s style={{ background: vars['--slide-muted'] }} />
              </span>
              <span className="yd-theme-name">{name}</span>
            </label>
          )
        })}
      </div>
    </div>
  )
}

export function SlidesDocView({ presentationId }: { presentationId: string }) {
  const t = useTranslations('app.docs')
  const router = useRouter()

  const { data, isLoading, isError, refetch } = usePresentation(presentationId)
  const update = useUpdatePresentation()
  const del = useDeletePresentation()
  const exportJob = useExportPresentation(presentationId)
  const exportRunning = useExportDownload(exportJob)

  const { draft, setDraft } = useEntityDraft<PresentationShape>(
    data as PresentationShape | undefined,
    presentationId,
  )
  const [selected, setSelected] = useState(0)
  const [themeId, setThemeId] = useState<SlideThemeId>('ocean')

  const pendingRef = useRef<Record<string, unknown>>({})
  const lastCommittedRef = useRef<PresentationShape>({})
  const seededIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (data && seededIdRef.current !== presentationId) {
      seededIdRef.current = presentationId
      lastCommittedRef.current = data as PresentationShape
      pendingRef.current = {}
    }
  }, [data, presentationId])

  const commit = (patch: Record<string, unknown>) => {
    for (const key of Object.keys(patch)) {
      delete pendingRef.current[key]
    }
    lastCommittedRef.current = { ...lastCommittedRef.current, ...patch } as PresentationShape
    update.mutate({ id: presentationId, body: patch })
  }

  const flushRef = useRef<() => void>(() => {})
  flushRef.current = () => {
    if (Object.keys(pendingRef.current).length === 0) return
    const body = { ...pendingRef.current }
    pendingRef.current = {}
    update.mutate({ id: presentationId, body })
  }

  useEffect(() => {
    return () => {
      flushRef.current()
    }
  }, [])

  const slides = draft.slides ?? []

  return (
    <DocFrame
      kind="slides"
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
          <ExportMenu
            formats={['pptx', 'pdf']}
            onExport={(format) => exportJob.exportAs({ format })}
            running={exportRunning}
          />
          <DocMoreMenu
            title={draft.title ?? ''}
            onDelete={() => {
              pendingRef.current = {}
              del.mutate(presentationId, {
                onSuccess: () => router.push(routes.library({ type: 'slides' })),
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
        extra: <SlideThemePicker themeId={themeId} onSelect={setThemeId} />,
      }}
    >
      <SlidesBody
        presentationId={presentationId}
        slides={slides}
        selected={selected}
        onSelect={setSelected}
        themeId={themeId}
        onEditSlide={(_patch, nextSlides) => {
          setDraft((current) => ({ ...current, slides: nextSlides }))
          pendingRef.current.slides = nextSlides
        }}
        onCommitSlides={(next) => {
          setDraft((current) => ({ ...current, slides: next }))
          commit({ slides: next })
        }}
        onBlurSlides={() => {
          commit({ slides })
        }}
      />
    </DocFrame>
  )
}
