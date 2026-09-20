'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Download, Loader2, MoreHorizontal, Trash2 } from 'lucide-react'
import type { JobStatus } from '@app/types'
import { toast } from '@app/ui'
import {
  Button,
  LinkButton,
  LoadingRows,
  Menu,
  MenuItem,
  PageHead,
  Problem,
  SaveState,
  useConfirm,
  type SaveStatus,
} from '@/components/ua'

/** A textarea that grows with its text (a document body, not a box). */
export function AutoGrowTextarea({
  value,
  onChange,
  onBlur,
  className,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      className={className}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...rest}
    />
  )
}

/** One save chip for an editor, from the state of its update mutation. */
export function saveStatusOf(mutation: { isPending: boolean; isError: boolean; isSuccess: boolean }): SaveStatus {
  if (mutation.isPending) return 'saving'
  if (mutation.isError) return 'failed'
  if (mutation.isSuccess) return 'saved'
  return 'idle'
}

/**
 * An editor's head: breadcrumbs back to its list, the title (editable in
 * place, saved when it loses focus), one grey line, the save chip and the
 * editor's own actions.
 */
export function EditorHead({
  base,
  listLabel,
  title,
  onTitleChange,
  onTitleCommit,
  meta,
  status,
  actions,
}: {
  base: string
  listLabel: string
  title: string
  onTitleChange: (value: string) => void
  onTitleCommit: () => void
  meta?: ReactNode
  status: SaveStatus
  actions?: ReactNode
}) {
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const common = useTranslations('common')
  return (
    <PageHead
      size="compact"
      crumbs={[{ label: listLabel, href: base }, { label: title.trim() || tc('untitled') }]}
      crumbsLabel={common('breadcrumbs')}
      title={
        <input
          className="ua-title-input"
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          onBlur={onTitleCommit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          placeholder={tc('untitled')}
          aria-label={e('titleLabel')}
          maxLength={200}
        />
      }
      sub={meta}
      actions={
        <>
          <SaveState
            status={status}
            labels={{ saving: tc('saving'), saved: tc('saved'), failed: tc('saveFailed') }}
          />
          {actions}
        </>
      }
    />
  )
}

export type ExportFormat = 'pdf' | 'docx' | 'pptx'

interface ExportJob {
  isPending: boolean
  job: JobStatus | null | undefined
  reset: () => void
}

/**
 * Follows an export job. When the file is ready the teacher gets a toast with
 * a "Download" button: a click there opens the file (a popup opened from a
 * finished background job would be blocked).
 */
export function useExportDownload(job: ExportJob) {
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const handled = useRef<string | null>(null)

  useEffect(() => {
    const status = job.job?.status
    if (!job.job || handled.current === `${job.job.id}:${status}`) return
    if (status === 'completed') {
      handled.current = `${job.job.id}:${status}`
      const url = (job.job.result as { url?: string } | undefined)?.url
      if (url) {
        toast.success(tc('exportReady'), {
          duration: 20_000,
          action: { label: e('download'), onClick: () => window.open(url, '_blank', 'noopener') },
        })
      }
      job.reset()
    } else if (status === 'failed') {
      handled.current = `${job.job.id}:${status}`
      toast.error(tc('exportFailed'))
      job.reset()
    }
  }, [job, tc, e])

  return job.isPending || job.job?.status === 'queued' || job.job?.status === 'active'
}

const FORMAT_LABEL: Record<ExportFormat, 'exportPdf' | 'exportDocx' | 'exportPptx'> = {
  pdf: 'exportPdf',
  docx: 'exportDocx',
  pptx: 'exportPptx',
}

/** "Eksport" and its formats. */
export function ExportMenu<F extends ExportFormat>({
  formats,
  onExport,
  running,
  compact,
}: {
  formats: F[]
  onExport: (format: F) => void
  running: boolean
  /** Icon only (the phone dock). */
  compact?: boolean
}) {
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const icon = running ? <Loader2 size={17} className="ua-spin" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />
  return (
    <Menu
      side={compact ? 'top' : 'bottom'}
      trigger={
        compact ? (
          <Button iconOnly aria-label={e('exportMenu')} disabled={running}>
            {icon}
          </Button>
        ) : (
          <Button icon={icon} disabled={running}>
            {running ? tc('exporting') : e('exportMenu')}
          </Button>
        )
      }
    >
      {formats.map((format) => (
        <MenuItem key={format} icon={<Download size={17} aria-hidden="true" />} onSelect={() => onExport(format)}>
          {tc(FORMAT_LABEL[format as ExportFormat])}
        </MenuItem>
      ))}
    </Menu>
  )
}

/** The "…" menu: for now, delete (after asking). */
export function EditorMoreMenu({
  title,
  onDelete,
  after,
  side,
}: {
  title: string
  onDelete: (done: () => void) => void
  /** Where to go once it is deleted. */
  after: string
  side?: 'top' | 'bottom'
}) {
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const common = useTranslations('common')
  const confirm = useConfirm()
  const router = useRouter()

  async function remove() {
    const ok = await confirm({
      title: tc('deleteTitle', { title: title.trim() || tc('untitled') }),
      body: tc('deleteBody'),
      confirmLabel: tc('deleteConfirm'),
      cancelLabel: tc('deleteCancel'),
      closeLabel: common('close'),
    })
    if (ok) onDelete(() => router.push(after))
  }

  return (
    <Menu
      side={side ?? 'bottom'}
      trigger={
        <Button iconOnly aria-label={e('more')}>
          <MoreHorizontal size={20} aria-hidden="true" />
        </Button>
      }
    >
      <MenuItem tone="danger" icon={<Trash2 size={17} aria-hidden="true" />} onSelect={() => void remove()}>
        {tc('delete')}
      </MenuItem>
    </Menu>
  )
}

/** Loading and failure, inside the page frame (not a bare spinner). */
export function EditorState({
  status,
  base,
  onRetry,
}: {
  status: 'loading' | 'error'
  base: string
  onRetry: () => void
}) {
  const e = useTranslations('content.common.editor')
  const common = useTranslations('common')
  return (
    <div className="ua-page">
      {status === 'loading' ? (
        <>
          <div className="ua-head" aria-hidden="true">
            <div className="ua-head-text">
              <span className="ua-skel" style={{ width: 160, height: 14 }} />
              <span className="ua-skel" style={{ width: 'min(420px, 80%)', height: 34, marginTop: 14, borderRadius: 10 }} />
            </div>
          </div>
          <section className="ua-card">
            <LoadingRows rows={5} label={common('loading')} />
          </section>
        </>
      ) : (
        <section className="ua-card ua-page-error">
          <Problem title={e('loadFailed')} body={e('loadFailedBody')} retryLabel={common('retry')} onRetry={onRetry} />
          <div className="ua-form-actions" data-start="">
            <LinkButton href={base}>{e('backToList')}</LinkButton>
          </div>
        </section>
      )}
    </div>
  )
}

/**
 * A list of short lines (objectives, materials, tags) edited in place. A line
 * saves when it loses focus; adding or removing saves at once.
 */
export function InlineLines({
  value,
  onCommit,
  placeholder,
  emptyLabel,
  label,
}: {
  value: string[]
  onCommit: (next: string[]) => void
  placeholder: string
  emptyLabel: string
  label: string
}) {
  const e = useTranslations('content.common.editor')
  return (
    <div className="ua-lines">
      {value.length === 0 ? <p className="ua-hint">{emptyLabel}</p> : null}
      <ul aria-label={label}>
        {value.map((item, index) => (
          <li key={`${index}-${item}`} className="ua-reveal-host">
            <span className="ua-lines-dot" aria-hidden="true" />
            <input
              className="ua-inline-title"
              defaultValue={item}
              aria-label={`${label} ${index + 1}`}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
              onBlur={(event) => {
                const text = event.target.value.trim()
                if (text === item) return
                const next = [...value]
                if (text) next[index] = text
                else next.splice(index, 1)
                onCommit(next)
              }}
            />
            <Button
              tone="ghost"
              size="sm"
              iconOnly
              className="ua-reveal"
              aria-label={`${e('remove')}: ${item}`}
              onClick={() => onCommit(value.filter((_, i) => i !== index))}
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="ua-inline-add"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const input = form.elements.namedItem('line') as HTMLInputElement
          const text = input.value.trim()
          if (!text) return
          onCommit([...value, text])
          input.value = ''
        }}
      >
        <input name="line" className="ua-input" placeholder={placeholder} aria-label={placeholder} maxLength={300} />
        <Button type="submit">{e('add')}</Button>
      </form>
    </div>
  )
}
