'use client'

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FileUp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { Button, Dialog, Textarea } from '@/components/desk'
import { useBulkCreateStudents } from '@/features/students/hooks'
import { useJob } from '@/lib/jobs/useJob'
import { qk } from '@/lib/query/keys'
import { parseBulkStudents } from '../students-model'

interface BulkCreateResult {
  jobId?: string
  ok?: unknown[]
  failed?: unknown[]
}

export function BulkAddDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('app')
  const queryClient = useQueryClient()
  const bulk = useBulkCreateStudents(classroomId)
  const [text, setText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const fileRef = useRef<HTMLInputElement>(null)

  const finishImport = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] })
    void queryClient.invalidateQueries({ queryKey: qk.classrooms.dashboard(classroomId) })
    void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
    toast.success(t('students.bulkDialog.doneToast'))
    setJobId(undefined)
    setText('')
    onOpenChange(false)
  }, [classroomId, onOpenChange, queryClient, t])

  useEffect(() => {
    if (job?.status === 'completed') {
      finishImport()
    } else if (job?.status === 'failed') {
      toast.error(t('students.bulkDialog.failedToast'))
      setJobId(undefined)
    }
  }, [job?.status, finishImport, t])

  const parsed = parseBulkStudents(text)
  const busy = bulk.isPending || job?.status === 'active' || job?.status === 'queued'

  async function submit() {
    if (parsed.length === 0) return
    try {
      const res = (await bulk.mutateAsync({ classroomId, students: parsed })) as
        | BulkCreateResult
        | undefined
      if (res?.jobId) {
        setJobId(res.jobId)
        return
      }
      if (res?.failed && res.failed.length > 0 && (!res.ok || res.ok.length === 0)) {
        toast.error(t('students.bulkDialog.failedToast'))
        return
      }
      finishImport()
    } catch {
      /* Global API handler surfaces the error toast */
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const content = await file.text()
    setText((prev) => (prev ? `${prev}\n${content}` : content))
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('students.bulkDialog.title')}
      description={t('students.bulkDialog.description')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button
            tone="quiet"
            icon={<FileUp size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {t('students.bulkDialog.csvUpload')}
          </Button>
          <Button
            tone="primary"
            loading={busy}
            disabled={busy || parsed.length === 0}
            onClick={() => void submit()}
          >
            {busy
              ? t('students.bulkDialog.importing')
              : t('students.bulkDialog.submit')}
          </Button>
        </>
      }
    >
      <div className="yd-student-form">
        <Textarea
          rows={8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('students.bulkDialog.placeholder')}
          aria-label={t('students.bulkDialog.title')}
          spellCheck={false}
        />
        <p className="yd-student-bulk-hint" aria-live="polite">
          {parsed.length > 0
            ? t('students.bulkDialog.count', { count: parsed.length })
            : '\u00A0'}
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          hidden
          onChange={(event) => void onFile(event)}
        />
      </div>
    </Dialog>
  )
}
