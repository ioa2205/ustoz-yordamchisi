'use client'

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { FileUp } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, Textarea, UaDialog } from '@/components/ua'
import { useJob } from '@/lib/jobs/useJob'
import { useBulkCreateStudents } from './hooks'

interface ParsedStudent {
  fullName: string
  email?: string
  parentEmail?: string
}

/** Pasted text or CSV: one pupil per line, optionally `,email,parentEmail`. */
function parseStudents(text: string): ParsedStudent[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [fullName, email, parentEmail] = line.split(',').map((part) => part.trim())
      const out: ParsedStudent = { fullName: fullName ?? '' }
      if (email) out.email = email
      if (parentEmail) out.parentEmail = parentEmail
      return out
    })
    .filter((student) => student.fullName.length > 0)
}

/**
 * Add many pupils at once. The import runs as a background job; the dialog
 * waits for it and closes when the roster has them.
 */
export function BulkAddStudentsDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.roster')
  const common = useTranslations('common')
  const queryClient = useQueryClient()
  const bulk = useBulkCreateStudents(classroomId)
  const [text, setText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (job?.status === 'completed') {
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] })
      toast.success(t('importDone'))
      setJobId(undefined)
      setText('')
      onOpenChange(false)
    } else if (job?.status === 'failed') {
      toast.error(t('importFailed'))
      setJobId(undefined)
    }
  }, [job?.status, classroomId, queryClient, onOpenChange, t])

  const parsed = parseStudents(text)

  async function submit() {
    if (parsed.length === 0) return
    try {
      const res = await bulk.mutateAsync({ classroomId, students: parsed })
      setJobId(res.jobId)
    } catch {
      /* the global handler says what went wrong */
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const content = await file.text()
    setText((prev) => (prev ? `${prev}\n${content}` : content))
    if (fileRef.current) fileRef.current.value = ''
  }

  const busy = bulk.isPending || job?.status === 'active' || job?.status === 'queued'

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('bulkTitle')}
      description={t('bulkDescription')}
      closeLabel={common('close')}
      footer={
        <>
          <Button icon={<FileUp size={17} aria-hidden="true" />} onClick={() => fileRef.current?.click()} disabled={busy}>
            {t('csvUpload')}
          </Button>
          <Button tone="primary" onClick={() => void submit()} busy={busy} disabled={busy || parsed.length === 0}>
            {busy ? t('importing') : t('bulkSubmit')}
          </Button>
        </>
      }
    >
      <Textarea
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('bulkPlaceholder')}
        aria-label={t('bulkTitle')}
        spellCheck={false}
      />
      <p className="ua-hint ua-gap-top-sm" aria-live="polite">
        {parsed.length > 0 ? t('bulkCount', { count: parsed.length }) : ' '}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        hidden
        onChange={(e) => void onFile(e)}
      />
    </UaDialog>
  )
}
