'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { FileUp, ScanLine } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, Dialog, Progress } from '@/components/desk'
import { useScanQuiz } from '@/features/quizzes/hooks'
import { api, call } from '@/lib/api/client'

const MAX_SIZE = 20 * 1024 * 1024

export function QuizScanDialog({
  quizId,
  open,
  onOpenChange,
}: {
  quizId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('app.docs.quiz')
  const tKit = useTranslations('app.kit')
  const tStates = useTranslations('app.states')
  const tDocs = useTranslations('app.docs')
  const scan = useScanQuiz(quizId)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      setFile(null)
      setUploading(false)
      scan.reset()
    }
  }, [open, scan])

  useEffect(() => {
    if (scan.job?.status === 'completed') {
      toast.success(tKit('saveState.saved'))
      onOpenChange(false)
    } else if (scan.job?.status === 'failed') {
      toast.error(tKit('saveState.failed'))
    }
  }, [scan.job, onOpenChange, tKit])

  async function upload() {
    if (!file) return
    if (file.size > MAX_SIZE) {
      toast.error(t('scanPaperSizeLimit'))
      return
    }
    setUploading(true)
    try {
      const slot = await call(
        api.POST('/files/uploads', {
          body: {
            scope: 'quiz-scan',
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            size: file.size,
          },
        }),
      )
      const put = await fetch(slot.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'content-type': file.type || 'application/octet-stream' },
      })
      if (!put.ok) throw new Error('upload')
      scan.scan({ fileId: slot.fileId })
    } catch {
      toast.error(tStates('errorTitle') || tDocs('loadFailed'))
    } finally {
      setUploading(false)
    }
  }

  const grading = scan.isPending || scan.job?.status === 'queued' || scan.job?.status === 'active'
  const running = uploading || grading

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={t('scanPaperTitle')}
      description={t('scanPaperBody')}
      closeLabel={tKit('close')}
      footer={
        <>
          <Button tone="quiet" onClick={() => onOpenChange(false)} disabled={running}>
            {t('scanPaperCancel')}
          </Button>
          <Button
            tone="primary"
            icon={<ScanLine size={16} strokeWidth={1.75} aria-hidden="true" />}
            loading={running}
            disabled={!file || running}
            onClick={() => void upload()}
          >
            {uploading
              ? t('scanPaperUploading')
              : grading
                ? t('scanPaperGrading')
                : t('scanPaperSubmit')}
          </Button>
        </>
      }
    >
      <button
        type="button"
        className="yd-scan-drop"
        onClick={() => inputRef.current?.click()}
        disabled={running}
      >
        <FileUp size={22} strokeWidth={1.75} aria-hidden="true" />
        <b>{file ? file.name : t('scanPaperUpload')}</b>
        <small>{t('scanPaperSizeLimit')}</small>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      {grading ? (
        <div aria-live="polite" style={{ marginTop: 12 }}>
          <Progress value={scan.job?.progress ?? 8} label={t('scanPaperGrading')} />
        </div>
      ) : null}
    </Dialog>
  )
}
