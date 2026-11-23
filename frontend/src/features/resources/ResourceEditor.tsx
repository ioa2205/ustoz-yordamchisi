'use client'

import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'
import { ActionDock, Button, Textarea } from '@/components/ua'
import {
  AutoGrowTextarea,
  EditorHead,
  EditorMoreMenu,
  EditorState,
  ExportMenu,
  InlineLines,
  saveStatusOf,
  useExportDownload,
} from '@/features/_shared/editor'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useDeleteResource, useExportResource, useResource, useUpdateResource } from './hooks'
import { routes } from '@/lib/routes'

interface ResourceContent {
  kind: string
  body: string
  answerKey?: string
  [k: string]: unknown
}

interface ResourceShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  content?: ResourceContent
  tags?: string[]
}

/**
 * A material (concept 27): the document itself on a sheet of paper, and
 * beside it the answer key, tags and the files to print or share.
 */
export function ResourceEditor({ resourceId }: { resourceId: string }) {
  const t = useTranslations('content.resources')
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const { data, isLoading, isError, refetch } = useResource(resourceId)
  const update = useUpdateResource()
  const del = useDeleteResource()
  const exportJob = useExportResource(resourceId)
  const exportRunning = useExportDownload(exportJob)
  const resource = (data ?? {}) as ResourceShape
  const { draft, setDraft } = useEntityDraft<ResourceShape>(data as ResourceShape | undefined, resourceId)

  const commit = (patch: Partial<ResourceShape>) => update.mutate({ id: resourceId, body: patch as Record<string, unknown> })

  if (isLoading) return <EditorState status="loading" base={routes.library({ type: 'handout' })} onRetry={() => void refetch()} />
  if (isError) return <EditorState status="error" base={routes.library({ type: 'handout' })} onRetry={() => void refetch()} />

  const content: ResourceContent = draft.content ?? { kind: 'WORKSHEET', body: '' }
  const kindLabel = content.kind ? t(`kind${content.kind}` as 'kindWORKSHEET') : null
  const setContent = (patch: Partial<ResourceContent>) =>
    setDraft((current) => ({ ...current, content: { ...(current.content ?? content), ...patch } }))
  const exportAs = (format: 'pdf' | 'docx') => exportJob.exportAs({ format })

  return (
    <div className="ua-page">
      <EditorHead
        base={routes.library({ type: 'handout' })}
        listLabel={t('title')}
        title={draft.title ?? ''}
        onTitleChange={(value) => setDraft((current) => ({ ...current, title: value }))}
        onTitleCommit={() => {
          if ((draft.title ?? '') !== (resource.title ?? '')) commit({ title: draft.title ?? '' })
        }}
        meta={
          <span className="ua-meta">
            {kindLabel ? <span>{kindLabel}</span> : null}
            {draft.subject ? <span>{draft.subject}</span> : null}
            {draft.gradeLevel ? <span>{tc('gradeOption', { grade: draft.gradeLevel })}</span> : null}
          </span>
        }
        status={saveStatusOf(update)}
        actions={
          <div className="ua-desk-tools">
            <ExportMenu formats={['pdf', 'docx']} onExport={exportAs} running={exportRunning} />
            <EditorMoreMenu title={draft.title ?? ''} after={routes.library({ type: 'handout' })} onDelete={(done) => del.mutate(resourceId, { onSuccess: done })} />
          </div>
        }
      />

      <div className="ua-split">
        <article className="ua-card ua-paper ua-in" aria-label={t('body')}>
          <p className="ua-paper-meta">
            {[draft.gradeLevel ? tc('gradeOption', { grade: draft.gradeLevel }) : null, draft.subject].filter(Boolean).join(' • ')}
          </p>
          <h2 className="ua-paper-title">{draft.title?.trim() || tc('untitled')}</h2>
          <AutoGrowTextarea
            className="ua-paper-body"
            value={content.body ?? ''}
            onChange={(value) => setContent({ body: value })}
            onBlur={() => {
              if ((resource.content?.body ?? '') !== (draft.content?.body ?? '')) commit({ content: { ...content } })
            }}
            placeholder={t('bodyPlaceholder')}
            aria-label={t('body')}
          />
        </article>

        <div className="ua-stack">
          <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="rs-key">
            <div className="ua-card-head">
              <h2 id="rs-key" className="ua-card-title">
                {t('answerKey')}
              </h2>
            </div>
            <Textarea
              value={content.answerKey ?? ''}
              onChange={(event) => setContent({ answerKey: event.target.value })}
              onBlur={() => {
                if ((resource.content?.answerKey ?? '') !== (draft.content?.answerKey ?? '')) commit({ content: { ...content } })
              }}
              placeholder={t('answerKeyPlaceholder')}
              aria-labelledby="rs-key"
              rows={6}
            />
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="rs-tags">
            <div className="ua-card-head">
              <h2 id="rs-tags" className="ua-card-title">
                {e('tags')}
              </h2>
            </div>
            <InlineLines
              label={e('tags')}
              value={draft.tags ?? []}
              placeholder={e('tagPlaceholder')}
              emptyLabel={e('noTags')}
              onCommit={(next) => {
                setDraft((current) => ({ ...current, tags: next }))
                commit({ tags: next })
              }}
            />
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="rs-export">
            <div className="ua-card-head">
              <div>
                <h2 id="rs-export" className="ua-card-title">
                  {t('exportTitle')}
                </h2>
                <p className="ua-card-sub">{t('exportBody')}</p>
              </div>
            </div>
            <div className="ua-export-pair">
              <Button icon={<Download size={17} aria-hidden="true" />} busy={exportRunning} disabled={exportRunning} onClick={() => exportAs('pdf')}>
                PDF
              </Button>
              <Button icon={<Download size={17} aria-hidden="true" />} busy={exportRunning} disabled={exportRunning} onClick={() => exportAs('docx')}>
                Word
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ActionDock label={e('dockLabel')}>
        <ExportMenu formats={['pdf', 'docx']} onExport={exportAs} running={exportRunning} />
        <EditorMoreMenu side="top" title={draft.title ?? ''} after={routes.library({ type: 'handout' })} onDelete={(done) => del.mutate(resourceId, { onSuccess: done })} />
      </ActionDock>
    </div>
  )
}
