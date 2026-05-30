'use client'

import { Download, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Progress,
} from '@app/ui'
import { useExportJob } from './useExportJob'

/**
 * Blocking export progress modal. Subscribes to the job's progress, and when it
 * completes presents a download link (the user clicks — we never auto-download,
 * which browsers block anyway). Dismiss is disabled until done/failed.
 */
export function ExportProgressDialog({
  jobId,
  kind,
  open,
  onOpenChange,
  title,
}: {
  jobId: string | null
  kind: 'audit' | 'export'
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
}) {
  const t = useTranslations('admin')
  const job = useExportJob(open ? jobId : null, kind)
  const done = job.status === 'completed'
  const failed = job.status === 'failed'
  const closable = done || failed

  return (
    <Dialog open={open} onOpenChange={(o) => (closable ? onOpenChange(o) : null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {failed
              ? (job.error ?? t('exports.failed'))
              : done
                ? t('exports.ready')
                : t('exports.running')}
          </DialogDescription>
        </DialogHeader>

        {!done && !failed && (
          <div className="space-y-2">
            <Progress value={job.progress} />
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {job.progress}%
            </p>
          </div>
        )}

        <DialogFooter>
          {done && job.signedUrl && (
            <Button asChild>
              <a href={job.signedUrl} download>
                <Download className="mr-2 size-4" />
                {t('exports.download')}
              </a>
            </Button>
          )}
          <Button variant="outline" disabled={!closable} onClick={() => onOpenChange(false)}>
            {closable ? t('actions.cancel') : t('exports.pleaseWait')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
