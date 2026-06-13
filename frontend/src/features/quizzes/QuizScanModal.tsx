'use client'

import { useEffect, useState } from 'react'
import { Upload, ScanLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Progress,
  toast,
  cn,
} from '@app/ui'
import { api, call } from '@/lib/api/client'
import { useScanQuiz } from './hooks'

interface QuizScanModalProps {
  quizId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

const MAX_SIZE = 20 * 1024 * 1024

export function QuizScanModal({ quizId, open, onOpenChange }: QuizScanModalProps) {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const scan = useScanQuiz(quizId)
  const [file, setFile] = useState<File | null>(null)
  const [studentId, setStudentId] = useState('')
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!open) {
      setFile(null)
      setStudentId('')
      setUploading(false)
      scan.reset()
    }
  }, [open, scan])

  useEffect(() => {
    if (scan.job?.status === 'completed') {
      toast.success(tc('saved'))
      onOpenChange(false)
    } else if (scan.job?.status === 'failed') {
      toast.error(scan.job.error?.message ?? tc('saveFailed'))
    }
  }, [scan.job, onOpenChange, tc])

  const handleUpload = async () => {
    if (!file) return
    if (file.size > MAX_SIZE) {
      toast.error(t('scanPaperSizeLimit'))
      return
    }
    setUploading(true)
    try {
      const upload = await call(
        api.POST('/files/uploads', {
          body: {
            scope: 'quiz-scan',
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            size: file.size,
          },
        }),
      )
      const upRes = await fetch(upload.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'content-type': file.type || 'application/octet-stream' },
      })
      if (!upRes.ok) throw new Error('Upload failed')
      scan.scan({
        fileId: upload.fileId,
        studentId: studentId.trim() || undefined,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tc('saveFailed'))
    } finally {
      setUploading(false)
    }
  }

  const running =
    uploading ||
    scan.isPending ||
    scan.job?.status === 'queued' ||
    scan.job?.status === 'active'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('scanPaperTitle')}</DialogTitle>
          <DialogDescription>{t('scanPaperBody')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="quiz-scan-file">{t('scanPaperUpload')}</Label>
            <Input
              id="quiz-scan-file"
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs text-muted-foreground">{t('scanPaperSizeLimit')}</p>
          </div>

          <div className="space-y-1">
            <Label htmlFor="quiz-scan-student">{t('scanPaperStudent')}</Label>
            <Input
              id="quiz-scan-student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="student-id (optional)"
            />
          </div>

          {scan.job ? (
            <div className="space-y-2" aria-live="polite">
              {scan.job.status === 'queued' || scan.job.status === 'active' ? (
                <Progress
                  value={scan.job.progress ?? 8}
                  aria-label={t('scanPaperGrading')}
                />
              ) : null}
              <p
                className={cn(
                  'flex items-center gap-2 text-xs',
                  scan.job.status === 'completed' && 'text-success',
                  scan.job.status === 'failed' && 'text-destructive',
                  (scan.job.status === 'queued' || scan.job.status === 'active') &&
                    'text-ai-strong dark:text-ai',
                )}
              >
                {scan.job.status === 'queued' || scan.job.status === 'active'
                  ? t('scanPaperGrading')
                  : scan.job.status === 'completed'
                    ? tc('saved')
                    : scan.job.error?.message ?? tc('saveFailed')}
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <AppButton variant="ghost" onClick={() => onOpenChange(false)} disabled={running}>
            {t('scanPaperCancel')}
          </AppButton>
          <AppButton variant="ai" onClick={handleUpload} disabled={!file || running}>
            {uploading ? (
              <Upload className="size-4" />
            ) : (
              <ScanLine className="size-4" />
            )}
            {uploading
              ? t('scanPaperUploading')
              : scan.job?.status === 'active' || scan.job?.status === 'queued'
                ? t('scanPaperGrading')
                : t('scanPaperSubmit')}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
