'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useExportDownload } from '@/features/_shared/useExportDownload'
import {
  useDeleteResource,
  useExportResource,
  useResource,
  useUpdateResource,
} from '@/features/resources/hooks'
import { routes } from '@/lib/routes'
import { DocFrame } from '../DocFrame'
import { DocMoreMenu } from '../parts/DocMoreMenu'
import { ExportMenu } from '../parts/ExportMenu'
import {
  saveStatusOf,
  type ResourceContentShape,
  type ResourceShape,
} from '../parts/doc-helpers'
import { HandoutBody, HandoutDetailsExtra } from './HandoutBody'

export function HandoutDocView({ resourceId }: { resourceId: string }) {
  const t = useTranslations('app.docs')
  const router = useRouter()

  const { data, isLoading, isError, refetch } = useResource(resourceId)
  const update = useUpdateResource()
  const del = useDeleteResource()
  const exportJob = useExportResource(resourceId)
  const exportRunning = useExportDownload(exportJob)

  const { draft, setDraft } = useEntityDraft<ResourceShape>(
    data as ResourceShape | undefined,
    resourceId,
  )

  const pendingRef = useRef<Record<string, unknown>>({})
  const lastCommittedRef = useRef<ResourceShape>({})
  const seededIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (data && seededIdRef.current !== resourceId) {
      seededIdRef.current = resourceId
      lastCommittedRef.current = data as ResourceShape
      pendingRef.current = {}
    }
  }, [data, resourceId])

  const commit = (patch: Record<string, unknown>) => {
    for (const key of Object.keys(patch)) {
      delete pendingRef.current[key]
    }
    lastCommittedRef.current = { ...lastCommittedRef.current, ...patch } as ResourceShape
    update.mutate({ id: resourceId, body: patch })
  }

  const flushRef = useRef<() => void>(() => {})
  flushRef.current = () => {
    if (Object.keys(pendingRef.current).length === 0) return
    const body = { ...pendingRef.current }
    pendingRef.current = {}
    update.mutate({ id: resourceId, body })
  }

  useEffect(() => {
    return () => {
      flushRef.current()
    }
  }, [])

  const content: ResourceContentShape = draft.content ?? { kind: 'WORKSHEET', body: '' }

  const setContent = (patch: Partial<ResourceContentShape>) => {
    const nextContent = { ...content, ...patch }
    setDraft((current) => ({ ...current, content: nextContent }))
    pendingRef.current.content = nextContent
  }

  return (
    <DocFrame
      kind="handout"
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
            formats={['pdf', 'docx']}
            onExport={(format) => exportJob.exportAs({ format })}
            running={exportRunning}
          />
          <DocMoreMenu
            title={draft.title ?? ''}
            onDelete={() => {
              pendingRef.current = {}
              del.mutate(resourceId, {
                onSuccess: () => router.push(routes.library({ type: 'handout' })),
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
        extra: (
          <HandoutDetailsExtra
            kind={content.kind}
            onExport={(format) => exportJob.exportAs({ format })}
            exportRunning={exportRunning}
          />
        ),
      }}
    >
      <HandoutBody
        draft={draft}
        onBodyChange={(value) => setContent({ body: value })}
        onBodyBlur={() => {
          const nextBody = content.body ?? ''
          const prevBody = lastCommittedRef.current.content?.body ?? ''
          delete pendingRef.current.content
          if (nextBody !== prevBody) commit({ content: { ...content } })
        }}
        onAnswerKeyChange={(value) => setContent({ answerKey: value })}
        onAnswerKeyBlur={() => {
          const nextKey = content.answerKey ?? ''
          const prevKey = lastCommittedRef.current.content?.answerKey ?? ''
          delete pendingRef.current.content
          if (nextKey !== prevKey) commit({ content: { ...content } })
        }}
        onTagsCommit={(tags) => {
          setDraft((current) => ({ ...current, tags }))
          commit({ tags })
        }}
      />
    </DocFrame>
  )
}
